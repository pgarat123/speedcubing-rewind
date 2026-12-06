import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { YEAR } from '../config';
import type { SessionAssignment } from '../lib/timer/classify';
import type { TimerParseErrorCode } from '../lib/timer/cstimer';
import type { TimerExport } from '../lib/timer/types';
import { loadCatalog } from '../lib/wca/catalog';
import { loadPercentiles } from '../lib/wca/percentile';
import { createWcaClient } from '../lib/wca/client';
import { loadWcaData, type WcaData } from '../lib/wca/load';
import { completeWcaLogin, logout, storedToken } from '../lib/wca/oauth';
import type { WcaMe } from '../lib/wca/types';
import type { MainEventChoice } from '../story/mainEvent';
import { parseInWorker, type SessionSummary } from '../workers/protocol';

export type Screen = 'home' | 'depot' | 'sessions' | 'story';

export type WcaState =
  | { status: 'off' }
  | { status: 'loading'; progress?: [number, number]; me?: WcaMe['me'] }
  | { status: 'ready'; me: WcaMe['me'] | null; data: WcaData }
  | { status: 'no_wca_id'; me: WcaMe['me'] }
  | { status: 'error'; message: string };

export type TimerState =
  | { status: 'none' }
  | { status: 'parsing'; fileName: string }
  | { status: 'ready'; fileName: string; data: TimerExport; summaries: SessionSummary[]; assignments: Record<string, SessionAssignment> }
  | { status: 'error'; fileName: string; code: TimerParseErrorCode | 'read_failed' };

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
  loadFile: (file: File) => void;
  clearFile: () => void;
  setAssignment: (a: SessionAssignment) => void;
  home: Place | null;
  setHome: (p: Place | null) => void;
  firstName: string;
  setFirstName: (n: string) => void;
  mainEventChoice: MainEventChoice;
  setMainEventChoice: (c: MainEventChoice) => void;
}

const Ctx = createContext<AppState | null>(null);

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
  const started = useRef(false);

  const go = useCallback((s: Screen) => {
    setScreen(s);
    window.scrollTo(0, 0);
  }, []);

  const loadFor = useCallback(async (wcaId: string, me: WcaMe['me'] | null, token?: string) => {
    setWca({ status: 'loading', me: me ?? undefined });
    try {
      const [catalog, percentiles] = await Promise.all([loadCatalog(YEAR), loadPercentiles()]);
      const data = await loadWcaData(
        createWcaClient({ token }),
        wcaId,
        YEAR,
        (done, total) => setWca({ status: 'loading', me: me ?? undefined, progress: [done, total] }),
        catalog,
      );
      setWca({ status: 'ready', me, data: { ...data, percentiles } });
    } catch (e) {
      setWca({ status: 'error', message: e instanceof Error ? e.message : String(e) });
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
    const token = storedToken();
    if (token) void connectWithToken(token);
  }, [connectWithToken]);

  const loadFileRef = useRef<(f: File) => void>(() => undefined);

  const loadWcaId = useCallback((wcaId: string) => void loadFor(wcaId.trim().toUpperCase(), null), [loadFor]);

  const disconnectWca = useCallback(() => {
    logout();
    setWca({ status: 'off' });
  }, []);

  const loadFile = useCallback((file: File) => {
    setTimer({ status: 'parsing', fileName: file.name });
    file
      .text()
      .then((text) => parseInWorker(text, YEAR))
      .then((res) => {
        if (!res.ok) {
          setTimer({ status: 'error', fileName: file.name, code: res.code });
          return;
        }
        const assignments: Record<string, SessionAssignment> = {};
        for (const s of res.summaries) {
          const { sessionId, kind, event } = s.guess;
          assignments[sessionId] = event ? { sessionId, kind, event } : { sessionId, kind };
        }
        setTimer({ status: 'ready', fileName: file.name, data: res.data, summaries: res.summaries, assignments });
      })
      .catch(() => setTimer({ status: 'error', fileName: file.name, code: 'read_failed' }));
  }, []);

  loadFileRef.current = loadFile;

  // Mode dev : ?devExport=/local/cstimer.txt charge un export sans le sélecteur de fichiers,
  // ?devWcaId=XXXX charge un WCA ID public sans OAuth.
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const params = new URLSearchParams(window.location.search);
    const devWcaId = params.get('devWcaId');
    if (devWcaId) {
      void loadFor(devWcaId.toUpperCase(), null);
      setScreen('depot');
    }
    const path = params.get('devExport');
    if (!path?.startsWith('/local/')) return;
    void fetch(path)
      .then((r) => r.blob())
      .then((b) => {
        loadFileRef.current(new File([b], path.split('/').pop() ?? 'export.txt'));
        setScreen('depot');
      });
  }, [loadFor]);

  const clearFile = useCallback(() => setTimer({ status: 'none' }), []);

  const setAssignment = useCallback((a: SessionAssignment) => {
    setTimer((t) => (t.status === 'ready' ? { ...t, assignments: { ...t.assignments, [a.sessionId]: a } } : t));
  }, []);

  const value = useMemo<AppState>(
    () => ({ screen, go, wca, loadWcaId, disconnectWca, timer, loadFile, clearFile, setAssignment, home, setHome, firstName, setFirstName, mainEventChoice, setMainEventChoice }),
    [screen, go, wca, loadWcaId, disconnectWca, timer, loadFile, clearFile, setAssignment, home, firstName, mainEventChoice],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
