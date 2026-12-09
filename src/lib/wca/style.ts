import { rankingKind } from '../events';
import { topShare, type PercentileTable } from './percentile';
import type { Season } from './season';
import type { WcaPersonResponse, WcaResult } from './types';

/**
 * Style de compétiteur : touche-à-tout ou spécialiste. Compter les solves
 * ne dit rien (il y a du 3x3 à chaque compétition) : on compare les épreuves
 * faites à celles proposées par les compétitions où l'on est allé.
 */

export type StyleKind = 'allRounder' | 'balanced' | 'specialist';

export interface EventStyle {
  event: string;
  /** Compétitions de l'année où l'épreuve a été faite. */
  comps: number;
  /** Compétitions de l'année où elle était proposée (quand on le sait). */
  offered: number;
  /** Classement mondial du PR actuel : moyenne si elle existe, sinon single ; toujours le single en blind. */
  best: { kind: 'single' | 'average'; value: number; share: number | null; ranks: { world: number; continent: number; country: number } | null } | null;
}

export interface Style {
  kind: StyleKind;
  distinct: number;
  /** Épreuves faites par compétition, en moyenne. */
  avgEntered: number;
  /** Épreuves proposées par compétition, en moyenne (0 si inconnu). */
  avgOffered: number;
  /** Part des épreuves proposées qu'on a faites (null si inconnu). */
  rate: number | null;
  /** Épreuve la plus faite (pour « Spécialiste du 3x3 »). */
  topEvent: string;
  /** Épreuves de l'année, la mieux classée au monde d'abord. */
  events: EventStyle[];
  bestEvent: EventStyle | null;
}

/**
 * Polyvalent : beaucoup d'épreuves ET la plupart de celles proposées (ou
 * presque toutes les épreuves WCA). 10 épreuves en n'en faisant que la moitié
 * à chaque compétition, c'est un profil équilibré, pas polyvalent.
 */
export const STYLE_RULES = { allRounderDistinct: 8, allRounderRate: 0.6, allRounderAlone: 14, specialistDistinct: 2, specialistRate: 0.25 } as const;

export function computeStyle(
  season: Season,
  results: readonly WcaResult[],
  person: WcaPersonResponse | null,
  percentiles: PercentileTable | null | undefined,
): Style | null {
  const comps = season.competitions.map((c) => c.competition);
  if (!comps.length) return null;
  const yearIds = new Set(comps.map((c) => c.id));

  const enteredByComp = new Map<string, Set<string>>();
  for (const r of results) {
    if (!yearIds.has(r.competition_id)) continue;
    const set = enteredByComp.get(r.competition_id) ?? new Set<string>();
    set.add(r.event_id);
    enteredByComp.set(r.competition_id, set);
  }

  let entered = 0;
  let offered = 0;
  let enteredWhereKnown = 0;
  const perEvent = new Map<string, { comps: number; offered: number }>();
  for (const c of comps) {
    const ev = enteredByComp.get(c.id) ?? new Set<string>();
    entered += ev.size;
    if (c.event_ids.length) {
      offered += c.event_ids.length;
      enteredWhereKnown += ev.size;
      for (const e of c.event_ids) perEvent.set(e, { comps: perEvent.get(e)?.comps ?? 0, offered: (perEvent.get(e)?.offered ?? 0) + 1 });
    }
    for (const e of ev) perEvent.set(e, { comps: (perEvent.get(e)?.comps ?? 0) + 1, offered: perEvent.get(e)?.offered ?? 0 });
  }

  const done = [...perEvent.entries()].filter(([, v]) => v.comps > 0);
  const events: EventStyle[] = done.map(([event, v]) => {
    const pr = person?.personal_records[event];
    const preferred = rankingKind(event);
    const kind = pr?.[preferred] ? preferred : pr?.single ? 'single' : pr?.average ? 'average' : null;
    const value = kind ? pr![kind]!.best : null;
    const share = kind && value && percentiles ? topShare(percentiles, event, kind, value) : null;
    const r = kind ? pr![kind]! : null;
    const ranks = r?.world_rank ? { world: r.world_rank, continent: r.continent_rank, country: r.country_rank } : null;
    return { event, comps: v.comps, offered: Math.max(v.offered, v.comps), best: kind && value ? { kind, value, share, ranks } : null };
  });
  events.sort((a, b) => (a.best?.share ?? 2) - (b.best?.share ?? 2) || b.comps - a.comps);

  const distinct = events.length;
  const rate = offered ? enteredWhereKnown / offered : null;
  const R = STYLE_RULES;
  const kind: StyleKind =
    distinct >= R.allRounderAlone || (distinct >= R.allRounderDistinct && (rate === null || rate >= R.allRounderRate))
      ? 'allRounder'
      : distinct <= R.specialistDistinct || (rate !== null && rate <= R.specialistRate)
        ? 'specialist'
        : 'balanced';
  const topEvent = [...events].sort((a, b) => b.comps - a.comps)[0]?.event ?? '333';
  const withShare = events.filter((e) => e.best?.share != null);

  return {
    kind,
    distinct,
    avgEntered: entered / comps.length,
    avgOffered: offered ? offered / comps.filter((c) => c.event_ids.length).length : 0,
    rate,
    topEvent,
    events,
    bestEvent: withShare[0] ?? null,
  };
}
