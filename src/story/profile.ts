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
  | 'elite'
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
  /** Autres traits marquants, cités en complément (au plus deux). */
  also: { key: ProfileKey; event?: string }[];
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
  /**
   * Spécialiste par le niveau : une ou deux épreuves (hors 3x3, que tout le
   * monde fait) dans le top 10 % mondial, au moins deux fois mieux classées
   * que son 3x3, sans autre épreuve à ce niveau.
   */
  standoutShare: 0.1,
  standoutVs333: 2,
  standoutBand: 1.5,
  /** Meilleure épreuve dans le top 0,2 % mondial. */
  eliteShare: 0.002,
} as const;

export function pickProfile(training: TrainingStats | null, season: Season | null, wca: WcaData | null, year: number, style: Style | null = null): Profile {
  const all = profileCandidates(training, season, wca, year, style);
  const [main, ...rest] = all.length ? all : [{ key: 'chill' as const, reason: null }];
  // Deux autres traits forts, en complément (« Bonus : All-rounder, Pilier de la communauté »).
  const also = rest.filter((p) => !WEAK.has(p.key)).slice(0, 2).map((p) => ({ key: p.key, event: typeof p.reason?.values.event === 'string' ? p.reason.values.event : undefined }));
  return { ...main!, also };
}

/** Traits trop faibles pour être cités en complément. */
const WEAK = new Set<ProfileKey>(['period_night', 'period_morning', 'period_afternoon', 'period_evening', 'rising', 'chill']);

/**
 * Tous les traits qui collent, du plus marquant au plus courant. Les traits de
 * compétiteur passent avant l'organisation : on est d'abord là pour cuber.
 */
function profileCandidates(training: TrainingStats | null, season: Season | null, wca: WcaData | null, year: number, style: Style | null): Omit<Profile, 'also'>[] {
  const R = PROFILE_RULES;
  const out: Omit<Profile, 'also'>[] = [];
  const comps = season?.competitions.length ?? 0;
  const hasTimer = Boolean(training && training.totalSolves > 0);

  if (season && wca && comps > 0) {
    // Une épreuve dans le top 0,2 % mondial : rien ne dit mieux qui on est.
    const best = style?.bestEvent;
    if (best?.best?.share != null && best.best.share <= R.eliteShare) {
      out.push({ key: 'elite', reason: { key: 'elite', values: { event: best.event, share: best.best.share } } });
    }
    const wins = countWins(season, wca);
    if (wins >= R.wins) out.push({ key: 'podiums', reason: { key: 'podiums', values: { count: wins } } });
    const standout = style ? standoutEvents(style) : null;
    if (standout) {
      out.push({
        key: 'specialist',
        reason: standout.length === 2
          ? { key: 'specialistDuo', values: { event: standout[0]!.event, event2: standout[1]!.event, share: standout[0]!.share } }
          : { key: 'specialistTop', values: { event: standout[0]!.event, share: standout[0]!.share } },
      });
    }
    if (style?.kind === 'allRounder' || (!style && season.events.length >= R.events)) {
      out.push({ key: 'allRounder', reason: { key: 'allRounder', values: { count: style?.distinct ?? season.events.length } } });
    }
    if (season.countries.length >= R.countries || season.travelKm >= R.travelKm) {
      // Un seul pays (beaucoup de km chez soi) : on parle des km, pas de « 1 pays ».
      const reason = season.countries.length >= 2 ? 'globetrotter' : 'globetrotterKm';
      out.push({ key: 'globetrotter', reason: { key: reason, values: { km: season.travelKm, countries: season.countries.length } } });
    }
    if (season.prs.length >= R.prs) out.push({ key: 'prMachine', reason: { key: 'prMachine', values: { count: season.prs.length, year } } });
    if (!standout && style?.kind === 'specialist' && style.topEvent !== '333') {
      const share = style.events.find((e) => e.event === style.topEvent)?.best?.share;
      out.push({ key: 'specialist', reason: share != null ? { key: 'specialistTop', values: { event: style.topEvent, share } } : { key: 'specialist', values: { event: style.topEvent } } });
    }
  }

  const staff = wca?.staff ?? [];
  if (staff.length >= R.staff) {
    const role = !staff.some((s) => s.delegate) ? 'organized' : !staff.some((s) => s.organizer) ? 'delegated' : 'both';
    out.push({ key: 'organizer', reason: { key: `organizer_${role}`, values: { count: staff.length, year } } });
  }

  const period = training?.activity.dominantPeriod ?? null;
  if (hasTimer && training && period && training.practiceMs / 3.6e6 >= R.grinderHours) {
    out.push({ key: `grinder_${period}`, reason: { key: 'grinder', values: { hours: Math.round(training.practiceMs / 3.6e6) } } });
  }
  if (comps >= R.competitions) out.push({ key: 'compAddict', reason: { key: 'compAddict', values: { count: comps, year } } });
  if (hasTimer && training) {
    const share = training.drillSolves / training.totalSolves;
    if (share >= R.drillShare && training.drillSolves >= R.drillSolves) out.push({ key: 'drillAddict', reason: { key: 'drillAddict', values: { share } } });
    if (period) out.push({ key: `period_${period}`, reason: { key: 'period', values: { share: training.activity.periodShare[period] } } });
  }
  if (comps > 0) out.push({ key: 'rising', reason: { key: 'rising', values: { count: comps } } });
  return out;
}

/**
 * Épreuves où l'on sort du lot : la meilleure hors 3x3 dans le top 10 %, au
 * moins deux fois mieux que le 3x3, et au plus une autre dans la même zone
 * (jusqu'à 1,5 fois sa part). Null si rien ne se détache.
 */
export function standoutEvents(style: Style): { event: string; share: number }[] | null {
  const R = PROFILE_RULES;
  const ranked = style.events
    .filter((e) => e.event !== '333' && e.best?.share != null)
    .map((e) => ({ event: e.event, share: e.best!.share! }))
    .sort((a, b) => a.share - b.share);
  const top = ranked[0];
  if (!top || top.share > R.standoutShare) return null;
  const cube = style.events.find((e) => e.event === '333')?.best?.share;
  if (cube != null && cube < top.share * R.standoutVs333) return null;
  const band = ranked.filter((e) => e.share <= top.share * R.standoutBand);
  return band.length <= 2 ? band : null;
}

/** Victoires en finale dans les compétitions de l'année. */
export function countWins(season: Season, wca: WcaData): number {
  const yearComps = new Set(season.competitions.map((c) => c.competition.id));
  return wca.results.filter((r) => yearComps.has(r.competition_id) && (r.round_type_id === 'f' || r.round_type_id === 'c') && r.pos === 1 && r.best > 0).length;
}
