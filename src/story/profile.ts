import type { TrainingStats } from '../lib/stats/training';
import type { WcaData } from '../lib/wca/load';
import type { Season } from '../lib/wca/season';
import type { Style } from '../lib/wca/style';

/**
 * Profil du récap : ce qui ressort le plus de l'année, avec la raison
 * affichée sous le titre. Les règles passent dans l'ordre, la première qui
 * colle l'emporte (des traits rares vers les plus courants).
 */

export type ProfileKey =
  | 'organizer'
  | 'podiums'
  | 'globetrotter'
  | 'prMachine'
  | 'allRounder'
  | 'specialist'
  | 'grinder_night'
  | 'grinder_morning'
  | 'grinder_afternoon'
  | 'grinder_evening'
  | 'compAddict'
  | 'drillAddict'
  | 'period_night'
  | 'period_morning'
  | 'period_afternoon'
  | 'period_evening'
  | 'rising'
  | 'chill';

export interface Profile {
  key: ProfileKey;
  /** Clé de la phrase d'explication (sans préfixe) et ses valeurs, null si rien à dire. */
  reason: { key: string; values: Record<string, number | string> } | null;
}

export const PROFILE_RULES = {
  wins: 3,
  countries: 3,
  travelKm: 5000,
  prs: 15,
  events: 8,
  grinderHours: 20,
  competitions: 8,
  drillShare: 0.5,
  drillSolves: 200,
  staff: 2,
} as const;

export function pickProfile(training: TrainingStats | null, season: Season | null, wca: WcaData | null, year: number, style: Style | null = null): Profile {
  const R = PROFILE_RULES;
  const comps = season?.competitions.length ?? 0;
  const hasTimer = Boolean(training && training.totalSolves > 0);
  // Organiser ou déléguer plusieurs compétitions dans l'année, c'est rare : ça passe avant tout.
  const staff = wca?.staff ?? [];
  if (staff.length >= R.staff) {
    const role = !staff.some((s) => s.delegate) ? 'organized' : !staff.some((s) => s.organizer) ? 'delegated' : 'both';
    return { key: 'organizer', reason: { key: `organizer_${role}`, values: { count: staff.length, year } } };
  }

  if (season && wca && comps > 0) {
    const wins = countWins(season, wca);
    if (wins >= R.wins) return { key: 'podiums', reason: { key: 'podiums', values: { count: wins } } };
    if (season.countries.length >= R.countries || season.travelKm >= R.travelKm) {
      return { key: 'globetrotter', reason: { key: 'globetrotter', values: { km: season.travelKm, countries: season.countries.length } } };
    }
    if (season.prs.length >= R.prs) return { key: 'prMachine', reason: { key: 'prMachine', values: { count: season.prs.length, year } } };
    // Touche-à-tout ou spécialiste : d'après les épreuves faites par rapport à celles proposées.
    if (style?.kind === 'allRounder' || (!style && season.events.length >= R.events)) {
      return { key: 'allRounder', reason: { key: 'allRounder', values: { count: style?.distinct ?? season.events.length } } };
    }
    if (style?.kind === 'specialist' && style.topEvent !== '333') {
      const share = style.events.find((e) => e.event === style.topEvent)?.best?.share;
      return { key: 'specialist', reason: share != null ? { key: 'specialistTop', values: { event: style.topEvent, share } } : { key: 'specialist', values: { event: style.topEvent } } };
    }
  }

  const period = training?.activity.dominantPeriod ?? null;
  if (hasTimer && training && period && training.practiceMs / 3.6e6 >= R.grinderHours) {
    return { key: `grinder_${period}`, reason: { key: 'grinder', values: { hours: Math.round(training.practiceMs / 3.6e6) } } };
  }
  if (comps >= R.competitions) return { key: 'compAddict', reason: { key: 'compAddict', values: { count: comps, year } } };
  if (hasTimer && training) {
    const share = training.drillSolves / training.totalSolves;
    if (share >= R.drillShare && training.drillSolves >= R.drillSolves) return { key: 'drillAddict', reason: { key: 'drillAddict', values: { share } } };
    if (period) return { key: `period_${period}`, reason: { key: 'period', values: { share: training.activity.periodShare[period] } } };
  }
  if (comps > 0) return { key: 'rising', reason: { key: 'rising', values: { count: comps } } };
  return { key: 'chill', reason: null };
}

/** Victoires en finale dans les compétitions de l'année. */
export function countWins(season: Season, wca: WcaData): number {
  const yearComps = new Set(season.competitions.map((c) => c.competition.id));
  return wca.results.filter((r) => yearComps.has(r.competition_id) && (r.round_type_id === 'f' || r.round_type_id === 'c') && r.pos === 1 && r.best > 0).length;
}
