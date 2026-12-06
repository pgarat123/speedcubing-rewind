import type { EventId } from '../lib/events';
import type { HomeVsComp } from '../lib/stats/cross';
import type { EventStats, TrainingStats } from '../lib/stats/training';
import type { WcaData } from '../lib/wca/load';
import { percentileJumps, type PercentileJump } from '../lib/wca/percentile';
import type { Season } from '../lib/wca/season';

/**
 * Choisit les cartes de la story selon les données disponibles.
 * Une carte sans données est sautée, jamais affichée vide.
 */

export interface StoryInput {
  name: string;
  wca: WcaData | null;
  season: Season | null;
  training: TrainingStats | null;
  cross: HomeVsComp | null;
  home: { label: string; lat: number; lon: number } | null;
  /** Épreuve principale (choisie ou déduite) : met en avant ses résultats. */
  mainEvent: EventId;
}

export type ProfileTier = 'grinder' | 'regular' | 'casual' | 'competitor';
export type ProfilePeriod = 'morning' | 'afternoon' | 'evening' | 'night' | 'none';

export interface RecapTile {
  key: 'competitions' | 'prs' | 'practice' | 'solves' | 'single' | 'average' | 'activeDays' | 'streak' | 'longest' | 'countries' | 'officialSolves';
  value: number;
  event?: string;
  avgSize?: 5 | 12 | 100;
}

export type CardSpec =
  | { id: 'intro'; name: string; hasWca: boolean; hasTimer: boolean }
  | { id: 'competitions'; season: Season }
  | { id: 'route'; season: Season; home: StoryInput['home'] }
  | { id: 'events'; season: Season }
  | { id: 'records'; season: Season; wca: WcaData; mainEvent: EventId }
  | { id: 'jump'; jumps: PercentileJump[] }
  | { id: 'highlight'; season: Season; wca: WcaData }
  | { id: 'training'; training: TrainingStats }
  | { id: 'invite' }
  | { id: 'when'; training: TrainingStats }
  | { id: 'month'; training: TrainingStats }
  | { id: 'drills'; training: TrainingStats }
  | { id: 'progress'; training: TrainingStats; stats: EventStats }
  | { id: 'homeVsComp'; cross: HomeVsComp; wca: WcaData }
  | { id: 'recap'; name: string; tier: ProfileTier; period: ProfilePeriod; tiles: RecapTile[] };

export const MIN_SOLVES_FOR_PROGRESS = 100;
export const MIN_SOLVES_FOR_WHEN = 30;
/** Cartes bonus : mois de feu et drills, seulement si les chiffres disent quelque chose. */
export const MIN_SOLVES_FOR_MONTH = 100;
export const MIN_DRILL_SOLVES = 50;

export function buildStory(input: StoryInput): CardSpec[] {
  const { season, training, wca, cross } = input;
  const hasComps = Boolean(season && wca && season.competitions.length > 0);
  const hasTimer = Boolean(training && training.totalSolves > 0);
  const cards: CardSpec[] = [{ id: 'intro', name: input.name, hasWca: hasComps, hasTimer }];

  if (hasComps && season && wca) {
    cards.push({ id: 'competitions', season });
    cards.push({ id: 'route', season, home: input.home });
    if (season.events.length) cards.push({ id: 'events', season });
    cards.push({ id: 'records', season, wca, mainEvent: input.mainEvent });
    const jumps = wca.percentiles ? percentileJumps(wca.percentiles, season.prs) : [];
    if (jumps.length) cards.push({ id: 'jump', jumps });
    if (season.highlight) cards.push({ id: 'highlight', season, wca });
  }

  if (hasTimer && training) {
    cards.push({ id: 'training', training });
    if (training.totalSolves >= MIN_SOLVES_FOR_WHEN) cards.push({ id: 'when', training });
    const progress = progressEvent(training, input.mainEvent);
    if (training.totalSolves >= MIN_SOLVES_FOR_MONTH) cards.push({ id: 'month', training });
    if (progress) cards.push({ id: 'progress', training, stats: progress });
    if (training.drillSolves >= MIN_DRILL_SOLVES && training.favoriteDrill) cards.push({ id: 'drills', training });
  } else if (hasComps) {
    cards.push({ id: 'invite' });
  }

  if (cross && wca && cross.comparisons.length > 0) cards.push({ id: 'homeVsComp', cross, wca });

  cards.push({ id: 'recap', name: input.name, ...profile(training, season), tiles: recapTiles(training, season, input.mainEvent) });
  return cards;
}

/**
 * Épreuve de la carte progression maison : l'épreuve principale si elle a
 * assez de solves, sinon la plus jouée au timer.
 */
export function progressEvent(training: TrainingStats, mainEvent?: EventId): EventStats | null {
  const main = training.events.find((e) => e.event === mainEvent);
  if (main && main.solves >= MIN_SOLVES_FOR_PROGRESS) return main;
  const best = [...training.events].sort((a, b) => b.solves - a.solves)[0];
  return best && best.solves >= MIN_SOLVES_FOR_PROGRESS ? best : null;
}

/** Épreuves à essayer pour maison vs compétition, dans l'ordre : la principale, puis le 3x3. */
export function crossEvents(training: TrainingStats | null, mainEvent: EventId): EventId[] {
  const fallback = training?.events.some((e) => e.event === '333') ? '333' : (training && progressEvent(training)?.event) || '333';
  return [...new Set([mainEvent, fallback])];
}

function profile(training: TrainingStats | null, season: Season | null): { tier: ProfileTier; period: ProfilePeriod } {
  if (!training || training.totalSolves === 0) return { tier: 'competitor', period: 'none' };
  const hours = training.practiceMs / 3.6e6;
  const tier: ProfileTier = hours >= 20 ? 'grinder' : hours >= 5 ? 'regular' : season && season.competitions.length >= 3 ? 'competitor' : 'casual';
  return { tier, period: training.activity.dominantPeriod ?? 'none' };
}

function recapTiles(training: TrainingStats | null, season: Season | null, mainEvent: EventId): RecapTile[] {
  const tiles: RecapTile[] = [];
  if (season && season.competitions.length) {
    tiles.push({ key: 'competitions', value: season.competitions.length });
    tiles.push({ key: 'prs', value: season.prs.length });
  }
  if (training && training.totalSolves) {
    tiles.push({ key: 'practice', value: training.practiceMs });
    tiles.push({ key: 'solves', value: training.totalSolves });
    const main = training.events.find((e) => e.event === mainEvent && e.single !== null) ?? progressEvent(training) ?? training.events[0];
    if (main?.single) tiles.push({ key: 'single', value: main.single, event: main.event });
    const avgSize = main?.ao100 ? 100 : main?.ao12 ? 12 : main?.ao5 ? 5 : null;
    if (main && avgSize) tiles.push({ key: 'average', value: (avgSize === 100 ? main.ao100 : avgSize === 12 ? main.ao12 : main.ao5)!, event: main.event, avgSize });
    tiles.push({ key: 'activeDays', value: training.activity.activeDays });
    if (training.activity.longestStreak) tiles.push({ key: 'streak', value: training.activity.longestStreak.days });
    const longest = training.groups.find((g) => g.kind === 'event');
    if (longest?.event) tiles.push({ key: 'longest', value: 0, event: longest.event });
  }
  if (season && season.competitions.length) {
    tiles.push({ key: 'countries', value: season.countries.length });
    tiles.push({ key: 'officialSolves', value: season.officialSolves });
  }
  const n = Math.min(9, tiles.length - (tiles.length % 3));
  return tiles.slice(0, Math.max(n, Math.min(3, tiles.length)));
}
