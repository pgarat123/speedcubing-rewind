import type { WcaCompetition } from './types';

/**
 * Catalogue statique des compétitions de l'année, généré depuis l'export
 * public WCA par scripts/build_data.py. Évite un appel API par compétition.
 */

interface CatalogFile {
  export_date: string;
  fields: string[];
  rows: [string, string, string, string, string, string, number, number, string[]?][];
}

export function parseCatalog(file: CatalogFile): Map<string, WcaCompetition> {
  const map = new Map<string, WcaCompetition>();
  for (const [id, name, city, country_iso2, start_date, end_date, lat, lon, events] of file.rows) {
    map.set(id, { id, name, city, country_iso2, start_date, end_date, latitude_degrees: lat, longitude_degrees: lon, event_ids: events ?? [] });
  }
  return map;
}

/** Charge le catalogue de l'année ; en cas d'échec, on retombe sur l'API. */
export async function loadCatalog(year: number, fetchImpl: typeof fetch = fetch): Promise<Map<string, WcaCompetition> | null> {
  try {
    const res = await fetchImpl(`/data/competitions-${year}.json`);
    if (!res.ok) return null;
    return parseCatalog((await res.json()) as CatalogFile);
  } catch {
    return null;
  }
}
