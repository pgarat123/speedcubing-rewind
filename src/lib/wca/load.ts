import { mapLimit, type WcaClient } from './client';
import type { PercentileTable } from './percentile';
import type { StaffedCompetition } from './staff';
import type { Community } from './community';
import type { YearStatsFile } from './yearStats';
import type { OldestPr } from './oldestPr';
import type { WcaCompetition, WcaPersonResponse, WcaResult } from './types';

export interface WcaData {
  person: WcaPersonResponse;
  results: WcaResult[];
  /**
   * Compétitions du compétiteur. Celles de l'année racontée (et après) sont
   * complètes ; les plus anciennes sont des substituts datés du 1er janvier de
   * leur année, ce qui suffit pour rejouer l'historique des PR.
   */
  competitions: Map<string, WcaCompetition>;
  /** Table des percentiles mondiaux, absente si le fichier n'a pas pu être chargé. */
  percentiles?: PercentileTable | null;
  /** Compétitions de l'année organisées ou déléguées (catalogue statique). */
  staff?: StaffedCompetition[];
  /** Cubeurs croisés pendant l'année (listes statiques de compétiteurs). */
  community?: Community | null;
  /** Repères de l'année et faits d'histoire (fichier statique). */
  yearStats?: YearStatsFile | null;
  /** Toute première compétition, datée si possible. */
  firstCompetition?: { id: string; name: string; date: string } | null;
  /** Dernière compétition, chargée seulement sans compétition dans l'année (année off). */
  lastCompetition?: { id: string; name: string; date: string } | null;
  /** PR le plus ancien encore debout, avec la compétition où il a été établi. */
  oldestPr?: (OldestPr & { competition: { id: string; name: string; date: string } }) | null;
}

/**
 * Première compétition : l'API renvoie les résultats dans l'ordre
 * chronologique, on prend la première de l'année la plus ancienne.
 */
export function firstCompetitionId(results: readonly WcaResult[]): string | null {
  let best: { id: string; year: number } | null = null;
  for (const r of results) {
    const y = competitionYear(r.competition_id) ?? 9999;
    if (!best || y < best.year) best = { id: r.competition_id, year: y };
  }
  return best?.id ?? null;
}

/** Les WCA ID de compétition finissent par leur année ("GanOpen2026"). */
export function competitionYear(id: string): number | null {
  const m = /(\d{4})$/.exec(id);
  const y = m ? Number(m[1]) : NaN;
  return y >= 2003 && y <= 2100 ? y : null;
}

/** Substitut sans appel réseau pour une compétition d'une année antérieure. */
export function placeholderCompetition(id: string, year: number): WcaCompetition {
  const date = `${year}-01-01`;
  return { id, name: id, city: '', country_iso2: '', start_date: date, end_date: date, latitude_degrees: 0, longitude_degrees: 0, event_ids: [] };
}

/**
 * Charge le profil, les résultats et les compétitions utiles d'un WCA ID.
 * L'API WCA limite fortement le débit : les compétitions de l'année viennent
 * du catalogue statique, et l'API n'est appelée que pour celles qui n'y sont
 * pas encore (export WCA plus ancien que la compétition).
 */
export async function loadWcaData(
  client: WcaClient,
  wcaId: string,
  year: number,
  onProgress?: (done: number, total: number) => void,
  catalog?: ReadonlyMap<string, WcaCompetition> | null,
): Promise<WcaData> {
  const [person, results] = await Promise.all([client.person(wcaId), client.results(wcaId)]);
  const ids = [...new Set(results.map((r) => r.competition_id))];
  const competitions = new Map<string, WcaCompetition>();
  const toFetch: string[] = [];
  for (const id of ids) {
    const y = competitionYear(id);
    const known = catalog?.get(id);
    if (known) competitions.set(id, known);
    else if (y !== null && y < year) competitions.set(id, placeholderCompetition(id, y));
    else toFetch.push(id);
  }

  let done = 0;
  onProgress?.(0, toFetch.length);
  const fetched = await mapLimit(toFetch, 2, async (id) => {
    const c = await client.competition(id);
    onProgress?.(++done, toFetch.length);
    return c;
  });
  for (const c of fetched) competitions.set(c.id, c);
  return { person, results, competitions };
}
