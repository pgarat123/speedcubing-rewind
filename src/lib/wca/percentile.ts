import { isMinorKind } from '../events';
import type { PrBroken } from './season';

/**
 * Position d'un temps dans le classement mondial actuel d'une épreuve, en
 * "top X %". Table générée par scripts/build_data.py depuis l'export WCA :
 * q[i] est le temps du compétiteur situé à la part shares[i] du classement.
 * Les parts vont de 0,01 % à 100 %, de plus en plus fines vers le sommet.
 */

export interface PercentileTable {
  export_date: string;
  /** Parts du classement, croissantes, de 0,0001 à 1. */
  shares: number[];
  events: Record<string, Partial<Record<'single' | 'average', { n: number; q: number[] }>>>;
  /**
   * Personnes qui ont tenté chaque épreuve, réussite ou non. En blind, 40 %
   * n'ont jamais réussi : la part se calcule sur elles, pas sur les seuls
   * classés (sinon le blind est pénalisé face aux épreuves où tout le monde réussit).
   */
  tried?: Record<string, number>;
  /** Continent de chaque pays (ISO2 → « _Europe »…). */
  continents?: Record<string, string>;
}

/**
 * Part de ceux qui ont tenté l'épreuve (à défaut, des classés) au moins aussi
 * rapides que `value` (0 à 1), ou null si inconnue.
 */
export function topShare(table: PercentileTable, event: string, kind: 'single' | 'average', value: number): number | null {
  const t = table.events[event]?.[kind];
  if (!t || value <= 0) return null;
  const ranked = rankedShare(table, t, value);
  const tried = table.tried?.[event];
  return tried && tried > t.n ? (ranked * t.n) / tried : ranked;
}

/** Part parmi les seuls classés. */
function rankedShare(table: PercentileTable, t: { n: number; q: number[] }, value: number): number {
  const q = t.q;
  // Nombre de points dont le temps est <= value (recherche dichotomique).
  let lo = 0;
  let hi = q.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (q[mid]! <= value) lo = mid + 1;
    else hi = mid;
  }
  // Mieux que le premier point : au moins aussi haut que la plus petite part connue.
  if (lo === 0) return Math.max(1 / t.n, table.shares[0]! / 2);
  return table.shares[lo - 1]!;
}

export interface PercentileJump {
  pr: PrBroken;
  /** Part avant le PR, null pour un premier résultat. */
  from: number | null;
  to: number;
  /**
   * Part des compétiteurs qui étaient devant et qu'on a dépassés :
   * (avant - après) / avant. Du top 80 % au top 40 % comme du top 0,2 % au
   * top 0,1 %, c'est 0,5 : la progression pèse pareil quel que soit le niveau.
   * 0 pour un premier résultat.
   */
  gain: number;
}

/**
 * Plusieurs PR dans la même épreuve et le même type comptent pour une seule
 * progression, du PR d'avant le premier jusqu'au dernier (2x2 single : du top
 * 39 % au top 14 %, pas deux lignes). Un premier résultat suivi d'autres PR
 * part de ce premier résultat. Les PR arrivent dans l'ordre chronologique.
 */
export function mergePrs(prs: readonly PrBroken[]): PrBroken[] {
  const groups = new Map<string, PrBroken[]>();
  for (const pr of prs) {
    const key = `${pr.event}/${pr.kind}`;
    groups.set(key, [...(groups.get(key) ?? []), pr]);
  }
  return [...groups.values()].map((g) => {
    const first = g[0]!;
    const last = g[g.length - 1]!;
    return g.length === 1 ? first : { ...last, previous: first.previous ?? first.value };
  });
}

/** PR de l'année classés par bond au classement mondial, le plus gros d'abord. */
export function percentileJumps(table: PercentileTable, prs: readonly PrBroken[]): PercentileJump[] {
  const out: PercentileJump[] = [];
  for (const pr of mergePrs(prs)) {
    // Moyenne de blind : on ne se compare pas aux autres là-dessus.
    if (isMinorKind(pr.event, pr.kind)) continue;
    // PR seulement égalé dans l'année : pas de bond au classement.
    if (pr.previous !== null && pr.value >= pr.previous) continue;
    const to = topShare(table, pr.event, pr.kind, pr.value);
    if (to === null) continue;
    const from = pr.previous === null ? null : topShare(table, pr.event, pr.kind, pr.previous);
    out.push({ pr, from, to, gain: from === null || from <= to ? 0 : (from - to) / from });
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
