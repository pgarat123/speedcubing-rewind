import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { YEAR } from '../config';
import type { SessionAssignment } from '../lib/timer/classify';
import type { TimerParseErrorCode } from '../lib/timer/cstimer';
import type { TimerExport } from '../lib/timer/types';
import { findStaffed } from '../lib/wca/staff';
import { loadCatalog } from '../lib/wca/catalog';
import { loadPercentiles } from '../lib/wca/percentile';
import { computeCommunity, loadCompetitorLists } from '../lib/wca/community';
import { loadYearStats } from '../lib/wca/yearStats';
import { findOldestPr } from '../lib/wca/oldestPr';
import { createWcaClient, WcaApiError } from '../lib/wca/client';
import { competitionYear, firstCompetitionId, loadWcaData, type WcaData } from '../lib/wca/load';
import { completeWcaLogin, logout, storedToken } from '../lib/wca/oauth';
import type { WcaMe } from '../lib/wca/types';
import type { MainEventChoice } from '../story/mainEvent';
import type { Exclusions } from '../lib/timer/exclude';
import type { NamedText } from '../lib/timer/import';
import { parseInWorker, type ParseProgress, type SessionSummary } from '../workers/protocol';

export type Screen = 'home' | 'depot' | 'sessions' | 'story' | 'shared';

/** Lien partageable : cubingrewind.com/2009ZEMD01 ouvre la story WCA de ce WCA ID. */
export const SHARED_PATH = /^\/(\d{4}[A-Za-z]{4}\d{2})\/?$/;

export function sharedLink(wcaId: string): string {
  return `${window.location.origin}/${wcaId}`;
}

export type WcaState =
  | { status: 'off' }
  | {
      status: 'loading';
      progress?: [number, number];
      me?: WcaMe['me'];
      /** WCA ID tapé à la main (profil public) : pas une connexion à un compte. */
      byId?: boolean;
    }
  | { status: 'ready'; me: WcaMe['me'] | null; data: WcaData }
  | { status: 'no_wca_id'; me: WcaMe['me'] }
  | { status: 'error'; message: string; notFound?: boolean };

export type TimerState =
  | { status: 'none' }
  | { status: 'parsing'; fileNames: string[]; progress?: ParseProgress }
  | {
      status: 'ready';
      fileNames: string[];
      /** Fichiers ignorés (format non reconnu...), les autres sont lus. */
      failed: { name: string; code: TimerParseErrorCode }[];
      /** Solves de l'année présents dans plusieurs fichiers, comptés une seule fois. */
      duplicates: number;
      data: TimerExport;
      summaries: SessionSummary[];
      assignments: Record<string, SessionAssignment>;
    }
  | { status: 'error'; fileNames: string[]; code: TimerParseErrorCode | 'read_failed' };

export interface Place {
  label: string;
  lat: number;
  lon: number;
}

interface AppState {
  screen: Screen;
  go: (s: Screen) => void;
  wca: WcaState;
  /** Charge un WCA ID sans OAuth (mode dev, l'API publique suffit). */
  loadWcaId: (wcaId: string) => void;
  disconnectWca: () => void;
  timer: TimerState;
  /** Ajoute des exports à ceux déjà chargés (même nom = remplacé). */
  addFiles: (files: File[]) => void;
  clearFiles: () => void;
  setAssignment: (a: SessionAssignment) => void;
  home: Place | null;
  setHome: (p: Place | null) => void;
  firstName: string;
  setFirstName: (n: string) => void;
  mainEventChoice: MainEventChoice;
  setMainEventChoice: (c: MainEventChoice) => void;
  /** Solves retirés à la main, par session. */
  excluded: Exclusions;
  setExcluded: (sessionId: string, keys: string[]) => void;
  /** WCA ID ouvert par un lien partagé (/2009ZEMD01), null sinon. */
  shared: string | null;
  /** Mode léger (téléphone peu puissant) : cube moins détaillé, sans vibrations. */
  lite: boolean;
  setLite: (on: boolean) => void;
  /** Quitte la story partagée : retour à l'accueil, sans toucher à la connexion WCA de la personne. */
  exitShared: () => void;
}

const Ctx = createContext<AppState | null>(null);

const LITE_KEY = 'rewind:lite';
/** Choix enregistré, sinon activé d'office sur les appareils à très peu de mémoire. */
function readLite(): boolean {
  try {
    const v = localStorage.getItem(LITE_KEY);
    if (v !== null) return v === '1';
  } catch {
    // Stockage indisponible : on se fie à l'appareil.
  }
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return memory !== undefined && memory <= 2;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp hors de AppProvider');
  return v;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [screen, setScreen] = useState<Screen>('home');
  const [wca, setWca] = useState<WcaState>({ status: 'off' });
  const [timer, setTimer] = useState<TimerState>({ status: 'none' });
  const [home, setHome] = useState<Place | null>(null);
  const [firstName, setFirstName] = useState('');
  const [mainEventChoice, setMainEventChoice] = useState<MainEventChoice>('auto');
  const [excluded, setExcludedState] = useState<Exclusions>({});
  const setExcluded = useCallback((sessionId: string, keys: string[]) => setExcludedState((e) => ({ ...e, [sessionId]: keys })), []);
  const [shared, setShared] = useState<string | null>(null);
  const [lite, setLiteState] = useState(readLite);
  const setLite = useCallback((on: boolean) => {
    setLiteState(on);
    try {
      localStorage.setItem(LITE_KEY, on ? '1' : '0');
    } catch {
      // Stockage indisponible (navigation privée) : le choix vaut pour cette visite.
    }
  }, []);
  const started = useRef(false);

  const go = useCallback((s: Screen) => {
    setScreen(s);
    window.scrollTo(0, 0);
  }, []);

  const loadFor = useCallback(async (wcaId: string, me: WcaMe['me'] | null, token?: string) => {
    setWca({ status: 'loading', me: me ?? undefined, byId: !me });
    try {
      const [catalog, percentiles, yearStats] = await Promise.all([loadCatalog(YEAR), loadPercentiles(), loadYearStats(YEAR)]);
      const client = createWcaClient({ token });
      const data = await loadWcaData(
        client,
        wcaId,
        YEAR,
        (done, total) => setWca({ status: 'loading', me: me ?? undefined, byId: !me, progress: [done, total] }),
        catalog,
      );
      const staff = catalog ? findStaffed(catalog.values(), data.person.person.name, new Date().toISOString().slice(0, 10)) : [];
      // Compétitions de l'année : cubeurs croisés. Première compétition : sa date, pour les faits d'histoire.
      const yearIds = [...data.competitions.values()].filter((c) => c.start_date.startsWith(String(YEAR))).map((c) => c.id);
      const firstId = firstCompetitionId(data.results);
      // Nom et date d'une compétition : déjà connus (catalogue de l'année), sinon un appel API.
      const competitionOf = (id: string) => {
        const known = data.competitions.get(id);
        return known && known.name !== known.id
          ? Promise.resolve({ id: known.id, name: known.name, date: known.start_date })
          : client.competition(id).then(
              (c) => ({ id: c.id, name: c.name, date: c.start_date }),
              () => ({ id, name: id, date: `${competitionYear(id) ?? YEAR}-01-01` }),
            );
      };
      const oldest = findOldestPr(data.results, data.person.personal_records ?? {}, YEAR);
      // Année off : la dernière compétition, pour la raconter.
      const lastId = yearIds.length === 0 ? data.results[data.results.length - 1]?.competition_id : undefined;
      const [lists, firstCompetition, oldestPr, lastCompetition] = await Promise.all([
        loadCompetitorLists(yearIds, YEAR),
        firstId ? competitionOf(firstId) : null,
        oldest ? competitionOf(oldest.competitionId).then((competition) => ({ ...oldest, competition })) : null,
        lastId ? competitionOf(lastId) : null,
      ]);
      const community = computeCommunity(lists, data.person.person.wca_id);
      setWca({ status: 'ready', me, data: { ...data, percentiles, staff, yearStats, community, firstCompetition, oldestPr, lastCompetition } });
    } catch (e) {
      setWca({ status: 'error', message: e instanceof Error ? e.message : String(e), notFound: e instanceof WcaApiError && e.status === 404 });
    }
  }, []);

  const connectWithToken = useCallback(
    async (token: string) => {
      setWca({ status: 'loading' });
      try {
        const { me } = await createWcaClient({ token }).me();
        if (!me.wca_id) {
          setWca({ status: 'no_wca_id', me });
          return;
        }
        await loadFor(me.wca_id, me, token);
      } catch (e) {
        logout();
        setWca({ status: 'error', message: e instanceof Error ? e.message : String(e) });
      }
    },
    [loadFor],
  );

  // Retour d'OAuth sur /callback, ou jeton encore présent dans l'onglet.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (window.location.pathname === '/callback') {
      const search = window.location.search;
      window.history.replaceState(null, '', '/');
      setScreen('depot');
      setWca({ status: 'loading' });
      completeWcaLogin(search)
        .then(connectWithToken)
        .catch((e: unknown) => setWca({ status: 'error', message: e instanceof Error ? e.message : String(e) }));
      return;
    }
    // Lien partagé : la story de ce WCA ID, sans connexion (l'API publique suffit).
    const m = SHARED_PATH.exec(window.location.pathname);
    if (m) {
      const id = m[1]!.toUpperCase();
      setShared(id);
      setScreen('shared');
      void loadFor(id, null);
      return;
    }
    const token = storedToken();
    if (token) void connectWithToken(token);
  }, [connectWithToken, loadFor]);

  const exitShared = useCallback(() => {
    window.history.replaceState(null, '', '/');
    setShared(null);
    setWca({ status: 'off' });
    setScreen('home');
    window.scrollTo(0, 0);
    // La personne était peut-être connectée dans cet onglet : on la reconnecte.
    const token = storedToken();
    if (token) void connectWithToken(token);
  }, [connectWithToken]);

  const loadWcaId = useCallback((wcaId: string) => void loadFor(wcaId.trim().toUpperCase(), null), [loadFor]);

  const disconnectWca = useCallback(() => {
    logout();
    setWca({ status: 'off' });
  }, []);

  // Textes bruts des exports chargés : on relit tout à chaque ajout pour fusionner les sessions.
  const filesRef = useRef<NamedText[]>([]);
  const assignmentsRef = useRef<Record<string, SessionAssignment>>({});

  const addFiles = useCallback((files: File[]) => {
    if (!files.length) return;
    const names = [...new Set([...filesRef.current.map((f) => f.name), ...files.map((f) => f.name)])];
    setTimer({ status: 'parsing', fileNames: names, progress: { phase: 'read', done: 0, total: files.length } });
    let read = 0;
    const onProgress = (progress: ParseProgress) => setTimer({ status: 'parsing', fileNames: names, progress });
    Promise.all(
      files.map(async (f) => {
        const text = await f.text();
        onProgress({ phase: 'read', done: ++read, total: files.length });
        return { name: f.name, text };
      }),
    )
      .then((added) => {
        const merged = [...filesRef.current.filter((f) => !added.some((a) => a.name === f.name)), ...added];
        filesRef.current = merged;
        return parseInWorker(merged, YEAR, onProgress);
      })
      .then((res) => {
        if (!res.ok) {
          setTimer({ status: 'error', fileNames: names, code: res.code });
          return;
        }
        // Les corrections déjà faites à l'écran Sessions sont gardées (ids stables par fichier).
        const assignments: Record<string, SessionAssignment> = {};
        for (const s of res.summaries) {
          const { sessionId, kind, event } = s.guess;
          assignments[sessionId] = assignmentsRef.current[sessionId] ?? (event ? { sessionId, kind, event } : { sessionId, kind });
        }
        assignmentsRef.current = assignments;
        setTimer({ status: 'ready', fileNames: res.files, failed: res.failed, duplicates: res.duplicates, data: res.data, summaries: res.summaries, assignments });
      })
      .catch(() => setTimer({ status: 'error', fileNames: names, code: 'read_failed' }));
  }, []);

  const addFilesRef = useRef(addFiles);
  addFilesRef.current = addFiles;

  // Mode dev : ?devExport=/local/a.txt (répétable) charge des exports sans le sélecteur de fichiers,
  // ?devWcaId=XXXX charge un WCA ID public sans OAuth.
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const params = new URLSearchParams(window.location.search);
    const devWcaId = params.get('devWcaId');
    if (devWcaId) {
      void loadFor(devWcaId.toUpperCase(), null);
      setScreen('depot');
    }
    const paths = params.getAll('devExport').filter((p) => p.startsWith('/local/'));
    if (!paths.length) return;
    void Promise.all(paths.map((p) => fetch(p.split('/').map(encodeURIComponent).join('/')).then(async (r) => new File([await r.blob()], p.split('/').pop() ?? 'export.txt')))).then((files) => {
      addFilesRef.current(files);
      setScreen('depot');
    });
  }, [loadFor]);

  const clearFiles = useCallback(() => {
    filesRef.current = [];
    assignmentsRef.current = {};
    setExcludedState({});
    setTimer({ status: 'none' });
  }, []);

  const setAssignment = useCallback((a: SessionAssignment) => {
    assignmentsRef.current = { ...assignmentsRef.current, [a.sessionId]: a };
    setTimer((t) => (t.status === 'ready' ? { ...t, assignments: { ...t.assignments, [a.sessionId]: a } } : t));
  }, []);

  const value = useMemo<AppState>(
    () => ({ screen, go, wca, loadWcaId, disconnectWca, timer, addFiles, clearFiles, setAssignment, home, setHome, firstName, setFirstName, mainEventChoice, setMainEventChoice, excluded, setExcluded, shared, exitShared, lite, setLite }),
    [screen, go, wca, loadWcaId, disconnectWca, timer, addFiles, clearFiles, setAssignment, home, firstName, mainEventChoice, excluded, setExcluded, shared, exitShared, lite, setLite],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
