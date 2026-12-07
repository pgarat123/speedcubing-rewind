import { useRef, useState, type DragEvent } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { YEAR } from '../config';
import { useApp, type Place } from '../state/app';
import { Check, ChevronDown, Upload } from '../ui/icons';
import { EVENT_IDS, EVENTS, type EventId } from '../lib/events';
import { autoMainEvent } from '../story/mainEvent';
import { field, primaryButton, ScreenFrame, StepHeader } from '../ui/parts';
import { useFmt } from '../story/fmt';

export default function Depot() {
  const { t } = useTranslation();
  const { go, wca, timer, addFiles, firstName, setFirstName, disconnectWca } = useApp();
  const withWca = wca.status !== 'off';
  const wcaReady = wca.status === 'ready';
  const yearSolves = timer.status === 'ready' ? timer.summaries.reduce((s, x) => s + x.yearSolves, 0) : 0;
  const canContinue = timer.status === 'ready' && yearSolves > 0 && wca.status !== 'loading';

  return (
    <ScreenFrame>
      <StepHeader n={withWca ? 2 : 1} total={withWca ? 3 : 2} onBack={() => go('home')} />

      {withWca && <WcaChip onDisconnect={disconnectWca} />}

      <h1 className="mt-[18px] text-[34px] leading-none font-black tracking-[-0.02em] [font-stretch:120%]">{t('depot.title')}</h1>
      <p className="mt-3 text-[15px] leading-[1.45] text-[#D6D5DC]">{withWca ? t('depot.leadWca') : t('depot.leadNoWca')}</p>

      <DropZone onFiles={addFiles} hasFiles={timer.status === 'ready' || timer.status === 'parsing'} />
      <FileStatus />

      <ExportHelp open={timer.status === 'none'} />

      {withWca ? (
        <CityField />
      ) : (
        <div className="mt-3.5 flex flex-col gap-2">
          <label htmlFor="prenom" className="text-sm font-bold">
            {t('depot.firstName')} <span className="font-medium text-quiet">{t('depot.optional')}</span>
          </label>
          <input id="prenom" className={field} type="text" autoComplete="given-name" maxLength={30} placeholder={t('depot.firstNamePlaceholder')} value={firstName} onChange={(e) => setFirstName(e.target.value)} />
        </div>
      )}

      <MainEventField />

      <div className="min-h-6 grow" />
      <button type="button" className={primaryButton} disabled={!canContinue} onClick={() => go('sessions')}>
        {t('depot.continue')}
      </button>
      {wcaReady && (
        <button type="button" onClick={() => go('story')} className="mt-1.5 flex h-11 cursor-pointer items-center justify-center text-[15px] font-semibold text-quiet hover:text-paper">
          {t('depot.skip')}
        </button>
      )}
    </ScreenFrame>
  );
}

/** Épreuve principale : déduite des données, modifiable. Personnalise plusieurs cartes. */
function MainEventField() {
  const { t } = useTranslation();
  const { wca, timer, mainEventChoice, setMainEventChoice } = useApp();
  const auto = autoMainEvent(wca.status === 'ready' ? wca.data : null, timer.status === 'ready' ? timer : null, YEAR);
  return (
    <div className="mt-3.5 flex flex-col gap-2">
      <label htmlFor="main-event" className="text-sm font-bold">
        {t('depot.mainEvent')}
      </label>
      <div className="relative">
        <select
          id="main-event"
          className={`${field} cursor-pointer appearance-none pr-10`}
          value={mainEventChoice}
          onChange={(e) => setMainEventChoice(e.target.value === 'auto' ? 'auto' : (e.target.value as EventId))}
          aria-describedby="main-event-hint"
        >
          <option value="auto">{t('depot.mainEventAuto', { event: EVENTS[auto].short })}</option>
          {EVENT_IDS.map((e) => (
            <option key={e} value={e}>{EVENTS[e].short}</option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-quiet" />
      </div>
      <span id="main-event-hint" className="text-xs text-quiet">{t('depot.mainEventHint')}</span>
    </div>
  );
}

const HELP_TABS = ['cstimer', 'twisty', 'other'] as const;

/** Aide pour trouver son export, par timer. */
function ExportHelp({ open }: { open: boolean }) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<(typeof HELP_TABS)[number]>('cstimer');
  const steps =
    tab === 'cstimer'
      ? [t('depot.help1'), <Trans key="2" i18nKey="depot.help2" components={{ b: <b className="text-paper" /> }} />, t('depot.help3')]
      : tab === 'twisty'
        ? [t('depot.twisty1'), t('depot.twisty2'), t('depot.twisty3')]
        : [t('depot.other1'), t('depot.other2'), t('depot.other3')];
  const label = { cstimer: 'csTimer', twisty: 'Twisty Timer', other: t('depot.otherTab') };
  return (
    <details className="mt-3.5 rounded-[14px] bg-[#18181D] px-4 pt-1 pb-3.5" open={open}>
      <summary className="flex min-h-11 cursor-pointer items-center text-[15px] font-bold">{t('depot.helpTitle')}</summary>
      <div role="tablist" className="mb-3 flex gap-1.5">
        {HELP_TABS.map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`h-8 cursor-pointer rounded-lg px-2.5 text-[13px] font-bold ${tab === k ? 'bg-paper text-ink' : 'border-[1.5px] border-line text-quiet'}`}
          >
            {label[k]}
          </button>
        ))}
      </div>
      <ol role="tabpanel" className="m-0 flex list-decimal flex-col gap-1.5 pl-5 text-sm leading-[1.4] text-[#D6D5DC]">
        {steps.map((st, i) => (
          <li key={i}>{st}</li>
        ))}
      </ol>
    </details>
  );
}

function WcaChip({ onDisconnect }: { onDisconnect: () => void }) {
  const { t } = useTranslation();
  const { wca, go } = useApp();
  if (wca.status === 'loading') {
    const p = wca.progress;
    return (
      <p role="status" className="mt-[22px] self-start rounded-full bg-graphite px-3 py-[7px] text-[13px] font-bold text-quiet">
        {p && p[1] > 0 ? t('depot.loadingComps', { done: p[0], total: p[1] }) : t('depot.loadingProfile')}
      </p>
    );
  }
  if (wca.status === 'ready') {
    const name = wca.data.person.person.name;
    return (
      <div className="mt-[22px] flex items-center gap-2 self-start rounded-full bg-[#143C28] py-[7px] pr-3 pl-2 text-[13px] font-bold text-[#7BE3A8]">
        <Check />
        {wca.me ? t('depot.connected') : t('depot.connectedAs', { name })}
      </div>
    );
  }
  const message = wca.status === 'no_wca_id' ? t('depot.noWcaId') : wca.status === 'error' ? t(wca.notFound ? 'depot.notFound' : 'depot.wcaError') : '';
  return (
    <div role="alert" className="mt-[22px] rounded-xl bg-[#3D1410] px-3.5 py-2.5 text-[13px] leading-[1.4] text-[#FFB4A8]">
      {message}{' '}
      <button
        type="button"
        className="cursor-pointer font-bold underline"
        onClick={() => {
          onDisconnect();
          // ID introuvable : retour à l'accueil pour en saisir un autre.
          if (wca.status === 'error' && wca.notFound) go('home');
        }}
      >
        {wca.status === 'error' && wca.notFound ? t('home.changeId') : t('depot.disconnect')}
      </button>
    </div>
  );
}

/** Zone de dépôt : un ou plusieurs exports (CubeTime exporte un fichier par session). */
function DropZone({ onFiles, hasFiles }: { onFiles: (f: File[]) => void; hasFiles: boolean }) {
  const { t } = useTranslation();
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    onFiles([...e.dataTransfer.files]);
  };
  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
      className={`mt-5 flex h-[136px] cursor-pointer flex-col items-center justify-center gap-2.5 rounded-[18px] border-2 border-dashed text-center transition focus-within:border-record ${
        over ? 'border-record bg-[#22221A]' : 'border-[#4A4A54] bg-[#16161B] hover:border-quiet'
      }`}
    >
      <input
        ref={input}
        type="file"
        multiple
        accept=".txt,.json,.csv,text/plain,text/csv,application/json"
        className="sr-only"
        onChange={(e) => {
          onFiles([...(e.target.files ?? [])]);
          e.target.value = '';
        }}
      />
      <span aria-hidden="true" className="flex size-12 items-center justify-center rounded-xl bg-record text-ink">
        <Upload />
      </span>
      <span className="text-[17px] font-extrabold">{hasFiles ? t('depot.dropMore') : t('depot.drop')}</span>
      <span className="px-3 text-[13px] text-quiet">{t('depot.dropHint')}</span>
    </label>
  );
}

function FileStatus() {
  const { t } = useTranslation();
  const f = useFmt();
  const { timer, clearFiles } = useApp();
  if (timer.status === 'none') return null;
  const label = (names: string[]) => (names.length === 1 ? names[0] : t('depot.files', { count: names.length }));
  if (timer.status === 'parsing') {
    return <p role="status" className="mt-2.5 text-sm text-quiet">{t('depot.parsing', { name: label(timer.fileNames) })}</p>;
  }
  const clear = (
    <button type="button" onClick={clearFiles} className="ml-auto shrink-0 cursor-pointer text-[13px] font-bold text-quiet underline hover:text-paper">
      {t('depot.clearFiles')}
    </button>
  );
  if (timer.status === 'error') {
    return (
      <div role="alert" className="mt-2.5 flex items-start gap-3 text-sm text-[#FFB4A8]">
        <span>{t(`depot.errors.${timer.code}`)}</span>
        {clear}
      </div>
    );
  }
  const count = timer.summaries.reduce((s, x) => s + x.yearSolves, 0);
  // Sessions lues dont aucun solve n'est dans l'année : on le dit, sinon on croit qu'elles manquent.
  const otherYears = timer.summaries.filter((x) => x.yearSolves === 0 && timer.data.sessions.find((d) => d.id === x.guess.sessionId)?.solves.length).length;
  return (
    <div className="mt-2.5 flex flex-col gap-1">
      <div role="status" className={`flex items-center gap-2 text-sm font-semibold ${count ? 'text-[#7BE3A8]' : 'text-[#FFB066]'}`}>
        {count > 0 && <Check />}
        <span className="min-w-0 truncate">
          {label(timer.fileNames)} · {count ? t('depot.fileReady', { count, n: f.int(count), year: YEAR }) : t('depot.fileNoYear', { year: YEAR })}
        </span>
        {clear}
      </div>
      {otherYears > 0 && <p className="text-xs leading-[1.4] text-quiet">{t('depot.otherYears', { count: otherYears, year: YEAR })}</p>}
      {timer.failed.length > 0 && (
        <p className="text-xs leading-[1.4] text-[#FFB066]">
          {t('depot.failed', { count: timer.failed.length, names: timer.failed.map((x) => x.name).join(', ') })}
        </p>
      )}
    </div>
  );
}

/** Ville facultative, géocodée avec l'API Open-Meteo (gratuite, sans clé, CORS ouvert). */
function CityField() {
  const { t, i18n } = useTranslation();
  const { home, setHome } = useApp();
  const [query, setQuery] = useState(home?.label.split(',')[0] ?? '');
  const [status, setStatus] = useState<'idle' | 'searching' | 'found' | 'not_found'>(home ? 'found' : 'idle');
  const last = useRef('');

  async function lookup() {
    const q = query.trim();
    if (q === last.current) return;
    last.current = q;
    if (!q) {
      setHome(null);
      setStatus('idle');
      return;
    }
    setStatus('searching');
    try {
      const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
      url.search = new URLSearchParams({ name: q, count: '1', language: i18n.language, format: 'json' }).toString();
      const res = await fetch(url);
      const data = (await res.json()) as { results?: { name: string; country?: string; admin1?: string; latitude: number; longitude: number }[] };
      const r = data.results?.[0];
      if (!r) {
        setHome(null);
        setStatus('not_found');
        return;
      }
      const place: Place = { label: [r.name, r.country].filter(Boolean).join(', '), lat: r.latitude, lon: r.longitude };
      setHome(place);
      setStatus('found');
    } catch {
      setHome(null);
      setStatus('not_found');
    }
  }

  const hint =
    status === 'searching' ? t('depot.citySearching') : status === 'found' && home ? t('depot.cityFound', { label: home.label }) : status === 'not_found' ? t('depot.cityNotFound') : t('depot.cityHint');

  return (
    <div className="mt-3.5 flex flex-col gap-2">
      <label htmlFor="ville" className="text-sm font-bold">
        {t('depot.city')} <span className="font-medium text-quiet">{t('depot.optional')}</span>
      </label>
      <input
        id="ville"
        className={field}
        type="text"
        autoComplete="address-level2"
        placeholder={t('depot.cityPlaceholder')}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onBlur={() => void lookup()}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            void lookup();
          }
        }}
        aria-describedby="ville-hint"
      />
      <span id="ville-hint" aria-live="polite" className={`text-xs ${status === 'found' ? 'text-[#7BE3A8]' : status === 'not_found' ? 'text-[#FFB066]' : 'text-quiet'}`}>
        {hint}
      </span>
    </div>
  );
}
