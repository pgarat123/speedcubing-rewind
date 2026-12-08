/**
 * Repères de l'année (public/data/stats-<année>.json, généré depuis l'export
 * WCA) : de quoi comparer un compétiteur aux autres, et quelques faits
 * d'histoire pour la carte ancienneté.
 */

export interface YearStatsFile {
  export_date: string;
  year: number;
  /** Compétiteurs classés au moins une fois dans l'année. */
  competitors: number;
  /** Nombre de compétitions de l'année → nombre de compétiteurs. */
  comps_hist: Record<string, number>;
  /** Année de première compétition (début du WCA ID) → compétiteurs de l'année. */
  start_hist: Record<string, number>;
  comps_by_year: Record<string, number>;
  people_by_year: Record<string, number>;
  /** Records du monde successifs du 3x3 (single) : [date, centièmes, nom, WCA ID]. */
  wr333: [string, number, string, string][];
}

export interface Comparison {
  mean: number;
  /** Part des compétiteurs de l'année qui ont fait moins. */
  below: number;
  /** Part de ceux qui ont fait exactement autant. */
  same: number;
}

function compare(hist: Record<string, number>, value: number, total: number): Comparison {
  let sum = 0;
  let below = 0;
  let same = 0;
  for (const [k, n] of Object.entries(hist)) {
    const v = Number(k);
    sum += v * n;
    if (v < value) below += n;
    else if (v === value) same += n;
  }
  return { mean: total ? sum / total : 0, below: total ? below / total : 0, same: total ? same / total : 0 };
}

/** Nombre de compétitions comparé aux compétiteurs de l'année. */
export function compareCompetitions(stats: YearStatsFile, count: number): Comparison {
  return compare(stats.comps_hist, count, stats.competitors);
}

/**
 * Saisons de compétition (2026 pour un début en 2026 : 1re saison), comparées
 * aux compétiteurs de l'année. below : part de ceux qui ont commencé après.
 */
export function compareSeniority(stats: YearStatsFile, startYear: number): Comparison {
  const seasons: Record<string, number> = {};
  for (const [y, n] of Object.entries(stats.start_hist)) seasons[String(stats.year - Number(y) + 1)] = n;
  return compare(seasons, stats.year - startYear + 1, stats.competitors);
}

/** Record du monde du 3x3 en vigueur à une date (YYYY-MM-DD), null avant le premier. */
export function wrAt(stats: YearStatsFile, date: string): { value: number; name: string; wcaId: string; date: string } | null {
  let cur: YearStatsFile['wr333'][number] | null = null;
  for (const r of stats.wr333) {
    if (r[0] <= date) cur = r;
    else break;
  }
  return cur ? { date: cur[0], value: cur[1], name: cur[2], wcaId: cur[3] } : null;
}

export async function loadYearStats(year: number, fetchImpl: typeof fetch = fetch): Promise<YearStatsFile | null> {
  try {
    const res = await fetchImpl(`/data/stats-${year}.json`);
    return res.ok ? ((await res.json()) as YearStatsFile) : null;
  } catch {
    return null;
  }
}
