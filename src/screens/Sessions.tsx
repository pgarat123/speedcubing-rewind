import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { YEAR } from '../config';
import { EVENT_IDS, EVENTS, isEventId } from '../lib/events';
import type { SessionAssignment } from '../lib/timer/classify';
import { useFmt } from '../story/fmt';
import { useApp } from '../state/app';
import { ArrowRight, ChevronDown } from '../ui/icons';
import { primaryButton, ScreenFrame, StepHeader } from '../ui/parts';
import type { SessionSummary } from '../workers/protocol';
import { liveSummary, type LiveSummary } from '../lib/timer/exclude';
import type { TimerSession } from '../lib/timer/types';
import SessionEditor from './SessionEditor';

/** FMC et MBLD ne se chronomètrent pas comme les autres : on ne les propose pas. */
const PICKABLE = EVENT_IDS.filter((e) => e !== '333fm' && e !== '333mbf');

export default function Sessions() {
  const { t } = useTranslation();
  const { go, wca, timer, setAssignment, excluded, setExcluded } = useApp();
  const [editing, setEditing] = useState<string | null>(null);
  if (timer.status !== 'ready') return null;
  const sessionById = new Map(timer.data.sessions.map((x) => [x.id, x]));
  const live = (id: string): LiveSummary | null => {
    const session = sessionById.get(id);
    return session ? liveSummary(session, YEAR, excluded[id]) : null;
  };
  const editedSession = editing ? sessionById.get(editing) : undefined;
  const withWca = wca.status !== 'off';

  const rows = timer.summaries.filter((s) => s.yearSolves > 0);
  const kindOf = (s: SessionSummary) => timer.assignments[s.guess.sessionId]?.kind ?? s.guess.kind;
  // Les sessions signalées restent dans "À vérifier" même corrigées, pour ne pas sauter sous le doigt.
  const groups = [
    { key: 'review', rows: rows.filter((s) => s.guess.needsReview) },
    { key: 'events', rows: rows.filter((s) => !s.guess.needsReview && kindOf(s) === 'event') },
    { key: 'drills', rows: rows.filter((s) => !s.guess.needsReview && kindOf(s) === 'drill') },
    { key: 'ignored', rows: rows.filter((s) => !s.guess.needsReview && kindOf(s) === 'ignore') },
  ].filter((g) => g.rows.length);

  return (
    <ScreenFrame>
      <StepHeader n={withWca ? 3 : 2} total={withWca ? 3 : 2} onBack={() => go('depot')} />
      <h1 className="mt-[22px] text-[30px] leading-[1.02] font-black tracking-[-0.02em] [font-stretch:120%]">{t('sessions.title')}</h1>
      <p className="mt-2.5 text-[15px] leading-[1.45] text-[#D6D5DC]">
        {rows.length ? t('sessions.lead', { count: rows.length, year: YEAR }) : t('sessions.noneInYear', { year: YEAR })}
      </p>
      {rows.length > 0 && <p className="mt-1.5 text-[13px] text-quiet">{t('sessions.editHint')}</p>}

      <div className="mt-1 grow">
        {groups.map((g) => (
          <section key={g.key} aria-labelledby={`grp-${g.key}`}>
            <h2 id={`grp-${g.key}`} className="mt-[18px] mb-1.5 text-xs font-extrabold tracking-[0.12em] text-quiet">
              {t(`sessions.${g.key}`)}
            </h2>
            {g.rows.map((s) => (
              <Row
                key={s.guess.sessionId}
                s={s}
                live={live(s.guess.sessionId)}
                assignment={timer.assignments[s.guess.sessionId]!}
                onChange={setAssignment}
                onEdit={() => setEditing(s.guess.sessionId)}
              />
            ))}
          </section>
        ))}
      </div>

      <OtherYears sessions={timer.data.sessions.filter((x) => x.solves.length > 0 && !rows.some((r) => r.guess.sessionId === x.id))} />

      {editedSession && (
        <SessionEditor
          session={editedSession}
          excluded={excluded[editedSession.id] ?? []}
          onSave={(keys) => setExcluded(editedSession.id, keys)}
          onClose={() => setEditing(null)}
        />
      )}

      {/* Marge noire sous le bouton : Safari teinte sa barre avec ce qui touche le bas de l'écran. */}
      <div className="sticky bottom-0 -mx-6 bg-gradient-to-b from-transparent to-ink to-30% px-6 pt-8 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <button type="button" className={primaryButton} onClick={() => go('story')}>
          {t('sessions.cta')}
          <ArrowRight />
        </button>
      </div>
    </ScreenFrame>
  );
}

function Row({
  s,
  live,
  assignment,
  onChange,
  onEdit,
}: {
  s: SessionSummary;
  live: LiveSummary | null;
  assignment: SessionAssignment;
  onChange: (a: SessionAssignment) => void;
  onEdit: () => void;
}) {
  const { t } = useTranslation();
  const f = useFmt();
  const value = assignment.kind === 'event' && assignment.event ? assignment.event : assignment.kind;
  const label = assignment.kind === 'event' && assignment.event ? EVENTS[assignment.event].short : t(`sessions.${assignment.kind}`);
  const isEvent = assignment.kind === 'event';
  const g = s.guess;

  return (
    <div className="flex items-center gap-3 border-b border-graphite py-2.5">
      {/* Toucher la session ouvre la fenêtre de nettoyage de ses solves. */}
      <button type="button" onClick={onEdit} aria-label={t('sessions.editAria', { name: s.name })} className="min-w-0 flex-1 cursor-pointer text-left">
        <div className="truncate text-base font-bold underline decoration-line decoration-1 underline-offset-4">{s.name}</div>
        <div className="mt-0.5 text-[13px] text-quiet">
          {t('sessions.solves', { count: live?.solves ?? s.yearSolves })} ·{' '}
          <span className="whitespace-nowrap">
            {t('common.mean')} <b className="font-mono font-medium text-[#D6D5DC]">{f.time(live ? live.meanMs : s.yearMeanMs)}</b>
          </span>{' '}
          ·{' '}
          <span className="whitespace-nowrap">
            {t('sessions.best')} <b className="font-mono font-medium text-[#D6D5DC]">{f.time(live ? live.bestMs : s.yearBestMs)}</b>
          </span>
          {live && live.removed > 0 && <span className="ml-1 whitespace-nowrap text-comp">· {t('sessions.removed', { count: live.removed })}</span>}
          {live && live.otherYears > 0 && <span className="ml-1 whitespace-nowrap">· {t('sessions.otherYearsCount', { count: live.otherYears, n: f.int(live.otherYears), year: YEAR })}</span>}
        </div>
        {g.needsReview && g.reason && (
          <div className="mt-1.5 text-xs leading-[1.35] text-[#FFB066]">
            {t(`sessions.warn.${g.reason}`, { event: g.scrambleEvent ? EVENTS[g.scrambleEvent].short : '', mean: f.time(s.yearMeanMs) })}
          </div>
        )}
      </button>
      {/* Un vrai <select> pour le clavier et les lecteurs d'écran, habillé en pastille. */}
      <label className={`relative flex h-10 min-w-[92px] shrink-0 items-center justify-between gap-1.5 rounded-[10px] pr-2.5 pl-3.5 text-sm font-extrabold focus-within:ring-2 focus-within:ring-record ${
        isEvent ? 'bg-paper text-ink' : assignment.kind === 'drill' ? 'border-[1.5px] border-record text-record' : 'border-[1.5px] border-line text-quiet'
      }`}>
        <span aria-hidden="true">{label}</span>
        <ChevronDown />
        <select
          aria-label={t('sessions.chipAria', { name: s.name, type: label })}
          className="absolute inset-0 cursor-pointer opacity-0"
          value={value}
          onChange={(e) => {
            const v = e.target.value;
            if (isEventId(v)) onChange({ sessionId: g.sessionId, kind: 'event', event: v });
            else onChange({ sessionId: g.sessionId, kind: v === 'ignore' ? 'ignore' : 'drill' });
          }}
        >
          {PICKABLE.map((e) => (
            <option key={e} value={e}>{EVENTS[e].short}</option>
          ))}
          <option value="drill">{t('sessions.drill')}</option>
          <option value="ignore">{t('sessions.ignore')}</option>
        </select>
      </label>
    </div>
  );
}

/**
 * Sessions lues mais sans solve dans l'année racontée : listées à part pour
 * qu'on ne croie pas qu'elles n'ont pas été chargées.
 */
function OtherYears({ sessions }: { sessions: TimerSession[] }) {
  const { t, i18n } = useTranslation();
  if (!sessions.length) return null;
  const monthYear = new Intl.DateTimeFormat(i18n.language === 'fr' ? 'fr-FR' : 'en-US', { month: 'short', year: 'numeric' });
  return (
    <section aria-labelledby="grp-other" className="mt-[18px]">
      <h2 id="grp-other" className="mb-1 text-xs font-extrabold tracking-[0.12em] text-quiet">
        {t('sessions.otherYears', { year: YEAR })}
      </h2>
      <p className="mb-1.5 text-xs leading-[1.4] text-quiet">{t('sessions.otherYearsHint', { year: YEAR })}</p>
      {sessions.map((x) => {
        const first = x.solves[0]!.timestamp;
        const last = x.solves[x.solves.length - 1]!.timestamp;
        const from = monthYear.format(first);
        const to = monthYear.format(last);
        return (
          <div key={x.id} className="flex items-baseline justify-between gap-3 border-b border-graphite py-2 text-[13px] text-quiet">
            <span className="min-w-0 truncate font-semibold text-[#D6D5DC]">{x.name}</span>
            <span className="shrink-0">
              {t('sessions.solves', { count: x.solves.length })} · {from === to ? from : `${from} – ${to}`}
            </span>
          </div>
        );
      })}
    </section>
  );
}
