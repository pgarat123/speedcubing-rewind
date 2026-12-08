import { mapLimit } from './client';

/**
 * Carte communauté : les cubeurs croisés pendant l'année. Les listes de
 * compétiteurs viennent de fichiers statiques (un par compétition, générés
 * depuis l'export WCA), chargés seulement pour les compétitions de l'utilisateur.
 */

/** [WCA ID, nom, pays ISO2] */
export type CompetitorRow = [string, string, string];

export interface Partner {
  wcaId: string;
  name: string;
  /** Compétitions de l'année partagées avec l'utilisateur. */
  shared: number;
}

export interface Community {
  /** Compétitions dont on connaît la liste des compétiteurs. */
  competitions: number;
  /** Cubeurs différents croisés (sans compter l'utilisateur). */
  met: number;
  countries: number;
  /** Croisés à au moins deux compétitions. */
  repeat: number;
  /** Les plus fidèles, du plus de compétitions partagées au moins. */
  partners: Partner[];
  /** Présents à toutes les compétitions de l'utilisateur (au moins 3). */
  always: Partner[];
}

/** "Xuanyi Geng (耿暄一)" → "Xuanyi Geng" : la WCA ajoute le nom local entre parenthèses. */
export function displayName(name: string): string {
  return name.replace(/\s*\([^)]*\)\s*$/, '').trim() || name;
}

export const MIN_COMPS_FOR_ALWAYS = 3;

export function computeCommunity(lists: readonly (readonly CompetitorRow[])[], selfId: string, topN = 5): Community | null {
  const known = lists.filter((l) => l.length > 0);
  if (!known.length) return null;
  const seen = new Map<string, Partner & { country: string }>();
  for (const list of known) {
    for (const [id, name, country] of new Map(list.map((r) => [r[0], r])).values()) {
      if (id === selfId) continue;
      const p = seen.get(id);
      if (p) p.shared++;
      else seen.set(id, { wcaId: id, name: displayName(name), country, shared: 1 });
    }
  }
  if (!seen.size) return null;
  const all = [...seen.values()];
  const byShared = all.filter((p) => p.shared >= 2).sort((a, b) => b.shared - a.shared || a.name.localeCompare(b.name));
  const strip = ({ wcaId, name, shared }: Partner): Partner => ({ wcaId, name, shared });
  return {
    competitions: known.length,
    met: all.length,
    countries: new Set(all.map((p) => p.country).filter(Boolean)).size,
    repeat: byShared.length,
    partners: byShared.slice(0, topN).map(strip),
    always: known.length >= MIN_COMPS_FOR_ALWAYS ? byShared.filter((p) => p.shared === known.length).map(strip) : [],
  };
}

/** Charge les listes de compétiteurs ; une liste absente (résultats pas encore publiés) est vide. */
export async function loadCompetitorLists(ids: readonly string[], year: number, fetchImpl: typeof fetch = fetch): Promise<CompetitorRow[][]> {
  return mapLimit(ids, 6, async (id) => {
    try {
      const res = await fetchImpl(`/data/competitors-${year}/${encodeURIComponent(id)}.json`);
      return res.ok ? ((await res.json()) as CompetitorRow[]) : [];
    } catch {
      return [];
    }
  });
}
