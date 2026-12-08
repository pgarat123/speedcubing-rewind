import { isEventId, isMinorKind } from '../events';
import { competitionYear } from './load';
import type { WcaPersonResponse, WcaResult } from './types';

/**
 * PR le plus ancien encore debout : parmi les records personnels actuels,
 * celui établi le plus tôt (l'API renvoie les résultats dans l'ordre
 * chronologique).
 */
export interface OldestPr {
  event: string;
  kind: 'single' | 'average';
  value: number;
  competitionId: string;
  /** Meilleur résultat de l'année racontée dans la même épreuve, null sans tentative. */
  thisYearBest: number | null;
}

export function findOldestPr(results: readonly WcaResult[], prs: WcaPersonResponse['personal_records'], year: number): OldestPr | null {
  let best: (OldestPr & { order: number }) | null = null;
  for (const [event, pr] of Object.entries(prs)) {
    // Épreuves retirées (multi à l'ancienne, magic…) : un record éternel n'a rien d'un exploit.
    // Le multi-blind est encodé (points, temps) : pas d'écart lisible.
    if (!isEventId(event) || event === '333mbf') continue;
    for (const kind of ['single', 'average'] as const) {
      // Une vieille moyenne de blind n'a rien d'un record solide : c'est le single qui compte.
      if (isMinorKind(event, kind)) continue;
      const value = pr[kind]?.best;
      if (!value || value <= 0) continue;
      const order = results.findIndex((r) => r.event_id === event && (kind === 'single' ? r.best : r.average) === value);
      if (order < 0) continue;
      if (!best || order < best.order) {
        const inYear = results.filter((r) => r.event_id === event && competitionYear(r.competition_id) === year).map((r) => (kind === 'single' ? r.best : r.average)).filter((v) => v > 0);
        best = { event, kind, value, competitionId: results[order]!.competition_id, thisYearBest: inYear.length ? Math.min(...inYear) : null, order };
      }
    }
  }
  if (!best) return null;
  const { order: _order, ...rest } = best;
  return rest;
}
