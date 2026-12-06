import { isEventId, type EventId } from '../lib/events';
import type { SessionAssignment } from '../lib/timer/classify';
import type { WcaCompetition, WcaResult } from '../lib/wca/types';
import type { SessionSummary } from '../workers/protocol';

/** Choix de l'utilisateur : une épreuve, ou 'auto' pour la déduire des données. */
export type MainEventChoice = EventId | 'auto';

/**
 * Épreuve principale déduite des données : celle avec le plus d'essais
 * officiels dans l'année, sinon la plus pratiquée au timer, sinon le 3x3.
 */
export function autoMainEvent(
  wca: { results: readonly WcaResult[]; competitions: ReadonlyMap<string, WcaCompetition> } | null,
  timer: { summaries: readonly SessionSummary[]; assignments: Record<string, SessionAssignment> } | null,
  year: number,
): EventId {
  const count = new Map<EventId, number>();
  if (wca) {
    for (const r of wca.results) {
      if (!wca.competitions.get(r.competition_id)?.start_date.startsWith(`${year}-`) || !isEventId(r.event_id)) continue;
      const n = r.attempts.filter((a) => a !== 0 && a !== -2).length;
      count.set(r.event_id, (count.get(r.event_id) ?? 0) + n);
    }
  }
  if (count.size === 0 && timer) {
    for (const s of timer.summaries) {
      const a = timer.assignments[s.guess.sessionId];
      if (a?.kind === 'event' && a.event) count.set(a.event, (count.get(a.event) ?? 0) + s.yearSolves);
    }
  }
  return [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '333';
}

export function resolveMainEvent(choice: MainEventChoice, auto: EventId): EventId {
  return choice === 'auto' ? auto : choice;
}
