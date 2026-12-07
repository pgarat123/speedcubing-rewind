import type { EventId } from '../lib/events';
import type { HomeVsComp } from '../lib/stats/cross';
import type { EventStats, TrainingStats } from '../lib/stats/training';
import type { WcaData } from '../lib/wca/load';
import { percentileJumps, type PercentileJump } from '../lib/wca/percentile';
import type { CompetitionVisit, Season } from '../lib/wca/season';
import type { StaffedCompetition } from '../lib/wca/staff';
import type { DayPeriod } from '../lib/stats/activity';
import { countWins, pickProfile, type Profile } from './profile';
import { computeStyle, type Style } from '../lib/wca/style';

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
  year: number;
}


export interface RecapTile {
  key: 'competitions' | 'prs' | 'staff' | 'best' | 'wins' | 'km' | 'events' | 'practice' | 'solves' | 'single' | 'average' | 'activeDays' | 'streak' | 'longest' | 'countries' | 'officialSolves';
  value: number;
  event?: string;
  avgSize?: 5 | 12 | 100;
}

export type CardSpec =
  | { id: 'intro'; name: string; hasWca: boolean; hasTimer: boolean; mainEvent: EventId }
  | { id: 'competitions'; season: Season }
  | { id: 'route'; season: Season; home: StoryInput['home'] }
  | { id: 'biggest'; biggest: Biggest }
  | { id: 'staff'; staff: StaffedCompetition[] }
  | { id: 'events'; season: Season; style: Style }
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
  | { id: 'recap'; name: string; profile: Profile; period: DayPeriod | null; tiles: RecapTile[] };

export const MIN_SOLVES_FOR_PROGRESS = 100;
export const MIN_SOLVES_FOR_WHEN = 30;
/** Cartes bonus : mois de feu et drills, seulement si les chiffres disent quelque chose. */
export const MIN_SOLVES_FOR_MONTH = 100;
export const MIN_DRILL_SOLVES = 50;

export function buildStory(input: StoryInput): CardSpec[] {
  const { season, training, wca, cross } = input;
  const hasComps = Boolean(season && wca && season.competitions.length > 0);
  const hasTimer = Boolean(training && training.totalSolves > 0);
  const cards: CardSpec[] = [{ id: 'intro', name: input.name, hasWca: hasComps, hasTimer, mainEvent: input.mainEvent }];
  const staff = wca?.staff ?? [];
  const style = hasComps && season && wca ? computeStyle(season, wca.results, wca.person, wca.percentiles) : null;

  if (hasComps && season && wca) {
    cards.push({ id: 'competitions', season });
    cards.push({ id: 'route', season, home: input.home });
    const biggest = biggestCompetition(season, wca, input.mainEvent);
    if (biggest) cards.push({ id: 'biggest', biggest });
    if (staff.length) cards.push({ id: 'staff', staff });
    if (season.events.length && style) cards.push({ id: 'events', season, style });
    cards.push({ id: 'records', season, wca, mainEvent: input.mainEvent });
    const jumps = wca.percentiles ? percentileJumps(wca.percentiles, season.prs) : [];
    if (jumps.length) cards.push({ id: 'jump', jumps });
    if (season.highlight) cards.push({ id: 'highlight', season, wca });
  }

  // Orga ou délégation sans avoir concouru dans l'année : la carte compte quand même.
  if (!hasComps && staff.length) cards.push({ id: 'staff', staff });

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

  cards.push({ id: 'recap', name: input.name, profile: pickProfile(training, season, wca, input.year, style), period: training?.activity.dominantPeriod ?? null, tiles: recapTiles(training, season, wca, input.mainEvent, style) });
  return cards;
}

export type RoundName = 'final' | 'first' | 'second' | 'semi';

/** Types de tour WCA : 1/d/0/h premier tour, 2/e deuxième, 3/g demi-finale, f/c finale. */
function roundName(id: string): RoundName {
  return id === 'f' || id === 'c' ? 'final' : id === '2' || id === 'e' ? 'second' : id === '3' || id === 'g' ? 'semi' : 'first';
}

export interface Biggest {
  visit: CompetitionVisit;
  competitors: number;
  countries: number;
  /** Meilleure place à cette compétition, en finale si possible. */
  best: { event: string; pos: number; round: RoundName } | null;
  /** La plus petite de l'année, pour l'écart. */
  smallest: { name: string; competitors: number } | null;
}

/** Carte « Ta plus grande compétition » : au moins deux compétitions dont on connaît l'affluence. */
export const MIN_COMPS_FOR_BIGGEST = 2;

export function biggestCompetition(season: Season, wca: WcaData, mainEvent?: string): Biggest | null {
  const known = season.competitions.filter((v) => (v.competition.competitors ?? 0) > 0);
  if (known.length < MIN_COMPS_FOR_BIGGEST) return null;
  const sorted = [...known].sort((a, b) => b.competition.competitors! - a.competition.competitors!);
  const top = sorted[0]!;
  const low = sorted[sorted.length - 1]!;
  // Meilleure place : en finale si possible, sinon au meilleur tour atteint.
  const rounds = wca.results.filter((r) => r.competition_id === top.competition.id && r.best !== 0 && r.pos > 0);
  const isFinal = (id: string) => id === 'f' || id === 'c';
  rounds.sort((a, b) => Number(isFinal(b.round_type_id)) - Number(isFinal(a.round_type_id)) || a.pos - b.pos || Number(b.event_id === mainEvent) - Number(a.event_id === mainEvent));
  const r0 = rounds[0];
  const best = r0 ? { event: r0.event_id, pos: r0.pos, round: roundName(r0.round_type_id) } : null;
  return {
    visit: top,
    competitors: top.competition.competitors!,
    countries: top.competition.countries ?? 0,
    best,
    smallest: low !== top && low.competition.competitors! < top.competition.competitors! ? { name: low.competition.name, competitors: low.competition.competitors! } : null,
  };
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

/**
 * Tuiles du récap (9 au plus, par lignes de 3). Avec les deux sources, on
 * mélange compétition et entraînement ; avec une seule, on puise dans la
 * sienne pour garder une grille pleine.
 */
function recapTiles(training: TrainingStats | null, season: Season | null, wca: WcaData | null, mainEvent: EventId, style: Style | null): RecapTile[] {
  const wcaTiles: RecapTile[] = [];
  if (season && season.competitions.length) {
    const wins = wca ? countWins(season, wca) : 0;
    wcaTiles.push({ key: 'competitions', value: season.competitions.length });
    wcaTiles.push({ key: 'prs', value: season.prs.length });
    if (wca?.staff?.length) wcaTiles.push({ key: 'staff', value: wca.staff.length });
    // Meilleure épreuve au classement mondial (top X %).
    if (style?.bestEvent?.best?.share != null) wcaTiles.push({ key: 'best', value: style.bestEvent.best.share, event: style.bestEvent.event });
    if (wins > 0) wcaTiles.push({ key: 'wins', value: wins });
    if (season.travelKm > 0) wcaTiles.push({ key: 'km', value: season.travelKm });
    wcaTiles.push({ key: 'events', value: season.events.length });
    wcaTiles.push({ key: 'officialSolves', value: season.officialSolves });
    wcaTiles.push({ key: 'countries', value: season.countries.length });
  }
  const timerTiles: RecapTile[] = [];
  if (training && training.totalSolves) {
    timerTiles.push({ key: 'practice', value: training.practiceMs });
    timerTiles.push({ key: 'solves', value: training.totalSolves });
    const main = training.events.find((e) => e.event === mainEvent && e.single !== null) ?? progressEvent(training) ?? training.events[0];
    if (main?.single) timerTiles.push({ key: 'single', value: main.single, event: main.event });
    const avgSize = main?.ao100 ? 100 : main?.ao12 ? 12 : main?.ao5 ? 5 : null;
    if (main && avgSize) timerTiles.push({ key: 'average', value: (avgSize === 100 ? main.ao100 : avgSize === 12 ? main.ao12 : main.ao5)!, event: main.event, avgSize });
    timerTiles.push({ key: 'activeDays', value: training.activity.activeDays });
    if (training.activity.longestStreak) timerTiles.push({ key: 'streak', value: training.activity.longestStreak.days });
    const longest = training.groups.find((g) => g.kind === 'event');
    if (longest?.event) timerTiles.push({ key: 'longest', value: 0, event: longest.event });
  }
  // Les deux : 4 tuiles compétition (dont victoires ou km), 5 d'entraînement.
  const tiles = wcaTiles.length && timerTiles.length ? [...wcaTiles.slice(0, 2), ...timerTiles.slice(0, 4), wcaTiles[2]!, ...timerTiles.slice(4, 6), ...wcaTiles.slice(3)] : [...wcaTiles, ...timerTiles];
  const n = Math.min(9, tiles.length - (tiles.length % 3));
  return tiles.slice(0, Math.max(n, Math.min(3, tiles.length)));
}
