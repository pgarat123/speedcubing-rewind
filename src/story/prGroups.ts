import type { PrBroken, RecordKind } from '../lib/wca/season';

/** Progression d'un PR dans l'année : valeur de départ, puis chaque amélioration. */
export interface PrChain {
  kind: RecordKind;
  /** PR avant l'année, null si c'est le premier résultat dans l'épreuve. */
  start: number | null;
  /** Valeurs successives, dans l'ordre chronologique ; la dernière est le PR actuel. */
  steps: number[];
}

export interface PrGroup {
  event: string;
  /** Nombre de PR battus dans l'épreuve (toutes progressions confondues). */
  count: number;
  chains: PrChain[];
}

/**
 * Regroupe les PR de l'année par épreuve (single puis moyenne).
 * Ordre : l'épreuve principale, puis les épreuves avec le plus de PR.
 */
export function groupPrs(prs: readonly PrBroken[], mainEvent?: string): PrGroup[] {
  const map = new Map<string, PrGroup>();
  for (const p of prs) {
    let g = map.get(p.event);
    if (!g) {
      g = { event: p.event, count: 0, chains: [] };
      map.set(p.event, g);
    }
    g.count++;
    let c = g.chains.find((x) => x.kind === p.kind);
    if (!c) {
      c = { kind: p.kind, start: p.previous, steps: [] };
      g.chains.push(c);
    }
    c.steps.push(p.value);
  }
  const groups = [...map.values()];
  for (const g of groups) g.chains.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'single' ? -1 : 1));
  const firstSeen = [...map.keys()];
  return groups.sort(
    (a, b) => Number(b.event === mainEvent) - Number(a.event === mainEvent) || b.count - a.count || firstSeen.indexOf(a.event) - firstSeen.indexOf(b.event),
  );
}

/**
 * Série de PR : le plus de compétitions d'affilée (dans l'année, dans l'ordre
 * des dates) avec au moins un PR. D'abord dans l'épreuve principale, parmi
 * les compétitions où on l'a faite ; sinon toutes épreuves confondues.
 */
export interface PrStreak {
  scope: 'main' | 'any';
  event: string | null;
  /** Compétitions d'affilée avec un PR. */
  count: number;
  /** Compétitions comptées (celles où l'épreuve a été faite, pour `main`). */
  total: number;
}

export const MIN_PR_STREAK = 2;

export function prStreak(
  prs: readonly { event: string; competitionId: string }[],
  results: readonly { event_id: string; competition_id: string }[],
  visits: readonly { competition: { id: string; start_date: string } }[],
  mainEvent?: string,
): PrStreak | null {
  const ordered = [...visits].sort((a, b) => a.competition.start_date.localeCompare(b.competition.start_date)).map((v) => v.competition.id);
  const longest = (ids: string[], hasPr: Set<string>) => {
    let best = 0;
    let run = 0;
    for (const id of ids) {
      run = hasPr.has(id) ? run + 1 : 0;
      best = Math.max(best, run);
    }
    return best;
  };
  if (mainEvent) {
    const did = new Set(results.filter((r) => r.event_id === mainEvent).map((r) => r.competition_id));
    const ids = ordered.filter((id) => did.has(id));
    const count = longest(ids, new Set(prs.filter((p) => p.event === mainEvent).map((p) => p.competitionId)));
    if (count >= MIN_PR_STREAK) return { scope: 'main', event: mainEvent, count, total: ids.length };
  }
  const count = longest(ordered, new Set(prs.map((p) => p.competitionId)));
  return count >= MIN_PR_STREAK ? { scope: 'any', event: null, count, total: ordered.length } : null;
}
