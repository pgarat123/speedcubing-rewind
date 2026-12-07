import type { WcaCompetition } from './types';

/**
 * Catalogue statique des compétitions de l'année, généré depuis l'export
 * public WCA par scripts/build_data.py. Évite un appel API par compétition.
 */

interface CatalogFile {
  export_date: string;
  fields: string[];
  rows: unknown[][];
}

export function parseCatalog(file: CatalogFile): Map<string, WcaCompetition> {
  const at = (name: string) => file.fields.indexOf(name);
  const idx = {
    id: at('id'), name: at('name'), city: at('city'), country: at('country_iso2'), start: at('start_date'), end: at('end_date'),
    lat: at('lat'), lon: at('lon'), events: at('event_ids'), organizers: at('organizers'), delegates: at('delegates'),
    competitors: at('competitors'), countries: at('countries'),
  };
  const get = <T,>(row: unknown[], i: number, fallback: T): T => (i >= 0 && row[i] !== undefined ? (row[i] as T) : fallback);
  const map = new Map<string, WcaCompetition>();
  for (const row of file.rows) {
    const id = get(row, idx.id, '');
    map.set(id, {
      id,
      name: get(row, idx.name, id),
      city: get(row, idx.city, ''),
      country_iso2: get(row, idx.country, ''),
      start_date: get(row, idx.start, ''),
      end_date: get(row, idx.end, ''),
      latitude_degrees: get(row, idx.lat, 0),
      longitude_degrees: get(row, idx.lon, 0),
      event_ids: get(row, idx.events, [] as string[]),
      organizers: get(row, idx.organizers, [] as string[]),
      delegates: get(row, idx.delegates, [] as string[]),
      competitors: get(row, idx.competitors, 0),
      countries: get(row, idx.countries, 0),
    });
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
