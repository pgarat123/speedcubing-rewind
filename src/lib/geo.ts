/**
 * Recherche de la ville facultative (carte Sur la route) via l'API de
 * géocodage Open-Meteo : gratuite, sans clé, CORS ouvert. Accepte un nom,
 * un code postal (« 91300 ») ou un nom suivi d'un début de code postal
 * (« Massy 91 ») pour départager les homonymes.
 */

export interface GeoResult {
  name: string;
  admin1?: string;
  admin2?: string;
  country?: string;
  country_code?: string;
  latitude: number;
  longitude: number;
  postcodes?: string[];
}

export interface CityQuery {
  /** Texte envoyé à l'API. */
  name: string;
  /** Début de code postal à retrouver dans les résultats (« 91 »), si l'utilisateur en a donné un. */
  postcodePrefix: string | null;
}

/** « Massy 91 » → nom « Massy » + code « 91 » ; « 91300 » est envoyé tel quel. */
export function parseCityQuery(raw: string): CityQuery {
  const q = raw.trim().replace(/\s+/g, ' ');
  const m = /^(.*\D)\s*\(?(\d{2,5})\)?$/.exec(q);
  if (m && m[1]!.trim().length >= 2) return { name: m[1]!.trim().replace(/[,(-]$/, '').trim(), postcodePrefix: m[2]! };
  return { name: q, postcodePrefix: null };
}

/**
 * Trie les résultats : ceux qui correspondent au code postal donné d'abord,
 * puis ceux du pays préféré (pays du profil WCA ou du navigateur), sinon
 * l'ordre de l'API (pertinence, population).
 */
export function rankCities(results: readonly GeoResult[], query: CityQuery, preferredCountry: string | null): GeoResult[] {
  const matchesPostcode = (r: GeoResult) => Boolean(query.postcodePrefix && r.postcodes?.some((p) => p.startsWith(query.postcodePrefix!)));
  const filtered = query.postcodePrefix && results.some(matchesPostcode) ? results.filter(matchesPostcode) : results;
  return filtered
    .map((r, i) => ({ r, i }))
    .sort((a, b) => {
      const pa = preferredCountry && a.r.country_code === preferredCountry ? 0 : 1;
      const pb = preferredCountry && b.r.country_code === preferredCountry ? 0 : 1;
      return pa - pb || a.i - b.i;
    })
    .map((x) => x.r);
}

/** « Essonne, Île-de-France, France » : de quoi distinguer deux Massy. */
export function cityDetail(r: GeoResult): string {
  return [r.admin2, r.admin1, r.country].filter((x, i, a) => x && a.indexOf(x) === i).join(', ');
}

export async function searchCities(raw: string, language: string, preferredCountry: string | null, signal?: AbortSignal): Promise<GeoResult[]> {
  const query = parseCityQuery(raw);
  if (query.name.length < 2) return [];
  const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
  url.search = new URLSearchParams({ name: query.name, count: '10', language, format: 'json' }).toString();
  const res = await fetch(url, { signal });
  const data = (await res.json()) as { results?: GeoResult[] };
  return rankCities(data.results ?? [], query, preferredCountry).slice(0, 6);
}
