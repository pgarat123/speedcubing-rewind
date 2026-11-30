import type { PrBroken } from './season';

/**
 * Position d'un temps dans le classement mondial actuel d'une épreuve, en
 * "top X %". Table générée par scripts/build_data.py depuis l'export WCA :
 * q[i] est le meilleur résultat atteint par les (i + 1) / quantiles premiers.
 * Permet de comparer les progrès entre épreuves : gagner 2 s en 2x2 pèse
 * plus que 10 s en 5x5.
 */

export interface PercentileTable {
  export_date: string;
  quantiles: number;
  events: Record<string, Partial<Record<'single' | 'average', { n: number; q: number[] }>>>;
}

/** Part des classés au moins aussi rapides que `value` (0 à 1), ou null si inconnue. */
export function topShare(table: PercentileTable, event: string, kind: 'single' | 'average', value: number): number | null {
  const t = table.events[event]?.[kind];
  if (!t || value <= 0) return null;
  const q = t.q;
  // Nombre de quantiles dont le temps est <= value (recherche dichotomique).
  let lo = 0;
  let hi = q.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (q[mid]! <= value) lo = mid + 1;
    else hi = mid;
  }
  return Math.max(1, lo) / q.length;
}

export interface PercentileJump {
  pr: PrBroken;
  /** Part avant le PR, null pour un premier résultat. */
  from: number | null;
  to: number;
  /** Points de pourcentage gagnés (0 pour un premier résultat). */
  gain: number;
}

/** PR de l'année classés par bond au classement mondial, le plus gros d'abord. */
export function percentileJumps(table: PercentileTable, prs: readonly PrBroken[]): PercentileJump[] {
  const out: PercentileJump[] = [];
  for (const pr of prs) {
    if (pr.event === '333mbf') continue;
    const to = topShare(table, pr.event, pr.kind, pr.value);
    if (to === null) continue;
    const from = pr.previous === null ? null : topShare(table, pr.event, pr.kind, pr.previous);
    out.push({ pr, from, to, gain: from === null ? 0 : from - to });
  }
  // Les améliorations d'abord, puis les premiers résultats du meilleur au moins bon.
  return out.sort((a, b) => b.gain - a.gain || a.to - b.to);
}

export async function loadPercentiles(fetchImpl: typeof fetch = fetch): Promise<PercentileTable | null> {
  try {
    const res = await fetchImpl('/data/percentiles.json');
    return res.ok ? ((await res.json()) as PercentileTable) : null;
  } catch {
    return null;
  }
}
