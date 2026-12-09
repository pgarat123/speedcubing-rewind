import type { EventId } from '../lib/events';
import type { HomeVsComp } from '../lib/stats/cross';
import type { EventStats, Sitting, TrainingStats } from '../lib/stats/training';
import type { WcaData } from '../lib/wca/load';
import { percentileJumps, type PercentileJump } from '../lib/wca/percentile';
import type { CompetitionVisit, Season } from '../lib/wca/season';
import type { StaffedCompetition } from '../lib/wca/staff';
import type { DayPeriod } from '../lib/stats/activity';
import { countWins, pickProfile, type Profile } from './profile';
import { computeStyle, type Style } from '../lib/wca/style';
import type { Community } from '../lib/wca/community';
import { displayName } from '../lib/wca/community';
import { compareCompetitions, wrAt, type Comparison, type YearStatsFile } from '../lib/wca/yearStats';
import { bestEventFor, RANK_MODES, rankOf, type RankMode } from './rankMode';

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
  /** Story ouverte par un lien partagé : pas d'invitation à déposer un export, celle de quelqu'un d'autre. */
  shared?: boolean;
}


export interface RecapTile {
  key: 'competitions' | 'prs' | 'staff' | 'best' | 'wins' | 'km' | 'events' | 'practice' | 'solves' | 'single' | 'average' | 'activeDays' | 'streak' | 'longest' | 'countries' | 'officialSolves' | 'careerComps' | 'careerEvents' | 'careerMedals';
  value: number;
  event?: string;
  avgSize?: 5 | 12 | 100;
  /** Tuile « meilleure épreuve » : l'épreuve et sa valeur (part ou rang) dans chaque mode de classement. */
  byMode?: Partial<Record<RankMode, { event: string; value: number }>>;
  country?: string;
  continent?: string | null;
}

export type CardSpec =
  | { id: 'intro'; name: string; hasWca: boolean; hasTimer: boolean; mainEvent: EventId; offYear?: boolean }
  | { id: 'offYear'; last: { id: string; name: string; date: string } | null; comps: number; medals: number; records: number; year: number }
  | { id: 'competitions'; season: Season; cmp: Comparison | null; career: number }
  | { id: 'seniority'; seniority: Seniority }
  | { id: 'community'; community: Community }
  | { id: 'route'; season: Season; home: StoryInput['home'] }
  | { id: 'biggest'; biggest: Biggest }
  | { id: 'staff'; staff: StaffedCompetition[] }
  | { id: 'events'; season: Season; style: Style; country: string; continent: string | null }
  | { id: 'records'; season: Season; wca: WcaData; mainEvent: EventId }
  | { id: 'oldestPr'; pr: NonNullable<WcaData['oldestPr']>; year: number }
  | { id: 'jump'; jumps: PercentileJump[] }
  | { id: 'highlight'; season: Season; wca: WcaData; tally: Tally }
  | { id: 'training'; training: TrainingStats }
  | { id: 'invite' }
  | { id: 'when'; training: TrainingStats }
  | { id: 'month'; training: TrainingStats }
  | { id: 'drills'; training: TrainingStats }
  | { id: 'progress'; training: TrainingStats; stats: EventStats }
  | { id: 'homeVsComp'; cross: HomeVsComp; wca: WcaData }
  | { id: 'marathon'; sitting: Sitting }
  | { id: 'recap'; name: string; profile: Profile; period: DayPeriod | null; tiles: RecapTile[]; wcaId: string | null; shared: boolean };

export const MIN_SOLVES_FOR_PROGRESS = 100;
export const MIN_SOLVES_FOR_WHEN = 30;
/** Cartes bonus : mois de feu et drills, seulement si les chiffres disent quelque chose. */
export const MIN_SOLVES_FOR_MONTH = 100;
export const MIN_DRILL_SOLVES = 50;
/** Carte plus longue session : au moins 30 min et 30 solves d'affilée. */
export const MIN_MARATHON_MS = 30 * 60_000;
export const MIN_MARATHON_SOLVES = 30;

export function buildStory(input: StoryInput): CardSpec[] {
  const { season, training, wca, cross } = input;
  const hasComps = Boolean(season && wca && season.competitions.length > 0);
  const hasTimer = Boolean(training && training.totalSolves > 0);
  // Profil WCA sans compétition dans l'année : on raconte la carrière.
  const offYear = Boolean(wca && !hasComps);
  const cards: CardSpec[] = [{ id: 'intro', name: input.name, hasWca: hasComps, hasTimer, mainEvent: input.mainEvent, offYear }];
  const staff = wca?.staff ?? [];
  const style = hasComps && season && wca ? computeStyle(season, wca.results, wca.person, wca.percentiles) : null;

  if (hasComps && season && wca) {
    const stats = wca.yearStats ?? null;
    cards.push({ id: 'competitions', season, cmp: stats ? compareCompetitions(stats, season.competitions.length) : null, career: wca.person.competition_count ?? 0 });
    const seniority = computeSeniority(wca, stats, input.year);
    if (seniority) cards.push({ id: 'seniority', seniority });
    cards.push({ id: 'route', season, home: input.home });
    const biggest = biggestCompetition(season, wca, input.mainEvent);
    if (biggest) cards.push({ id: 'biggest', biggest });
    if (wca.community && wca.community.met > 0) cards.push({ id: 'community', community: wca.community });
    if (staff.length) cards.push({ id: 'staff', staff });
    if (season.events.length && style) {
      const country = wca.person.person.country_iso2;
      cards.push({ id: 'events', season, style, country, continent: wca.percentiles?.continents?.[country] ?? null });
    }
    cards.push({ id: 'records', season, wca, mainEvent: input.mainEvent });
    // PR le plus ancien, s'il tient depuis avant l'année racontée.
    const old = wca.oldestPr;
    if (old && Number(old.competition.date.slice(0, 4)) < input.year) cards.push({ id: 'oldestPr', pr: old, year: input.year });
    const jumps = wca.percentiles ? percentileJumps(wca.percentiles, season.prs) : [];
    if (jumps.length) cards.push({ id: 'jump', jumps });
    if (season.highlight) cards.push({ id: 'highlight', season, wca, tally: tallyOf(season, wca) });
  }

  if (offYear && wca) {
    const p = wca.person;
    cards.push({ id: 'offYear', last: wca.lastCompetition ?? null, comps: p.competition_count ?? 0, medals: p.medals?.total ?? 0, records: p.records?.total ?? 0, year: input.year });
  }
  // Orga ou délégation sans avoir concouru dans l'année : la carte compte quand même.
  if (!hasComps && staff.length) cards.push({ id: 'staff', staff });
  // Ses PR, eux, tiennent toujours.
  if (offYear && wca?.oldestPr) cards.push({ id: 'oldestPr', pr: wca.oldestPr, year: input.year });

  if (hasTimer && training) {
    cards.push({ id: 'training', training });
    if (training.totalSolves >= MIN_SOLVES_FOR_WHEN) cards.push({ id: 'when', training });
    const progress = progressEvent(training, input.mainEvent);
    if (training.totalSolves >= MIN_SOLVES_FOR_MONTH) cards.push({ id: 'month', training });
    const sitting = training.longestSitting;
    if (sitting && sitting.durationMs >= MIN_MARATHON_MS && sitting.solves >= MIN_MARATHON_SOLVES) cards.push({ id: 'marathon', sitting });
    if (progress) cards.push({ id: 'progress', training, stats: progress });
    if (training.drillSolves >= MIN_DRILL_SOLVES && training.favoriteDrill) cards.push({ id: 'drills', training });
  } else if (hasComps && !input.shared) {
    cards.push({ id: 'invite' });
  }

  if (cross && wca && cross.comparisons.length > 0) cards.push({ id: 'homeVsComp', cross, wca });

  cards.push({ id: 'recap', name: input.name, profile: pickProfile(training, season, wca, input.year, style), period: training?.activity.dominantPeriod ?? null, tiles: recapTiles(training, season, wca, input.mainEvent, style), wcaId: wca?.person.person.wca_id ?? null, shared: Boolean(input.shared) });
  return cards;
}

/** Podiums en finale et records de l'année, pour la carte moment fort. */
export interface Tally {
  gold: number;
  silver: number;
  bronze: number;
  /** Records par code (NR, ER, AsR, NAR, SAR, AfR, OcR, WR), singles et moyennes confondus. */
  records: { code: string; count: number }[];
}

const RECORD_ORDER = ['WR', 'ER', 'AsR', 'NAR', 'SAR', 'AfR', 'OcR', 'NR'];

export function tallyOf(season: Season, wca: WcaData): Tally {
  const ids = new Set(season.competitions.map((c) => c.competition.id));
  const t: Tally = { gold: 0, silver: 0, bronze: 0, records: [] };
  const rec = new Map<string, number>();
  for (const r of wca.results) {
    if (!ids.has(r.competition_id)) continue;
    if ((r.round_type_id === 'f' || r.round_type_id === 'c') && r.best > 0) {
      if (r.pos === 1) t.gold++;
      else if (r.pos === 2) t.silver++;
      else if (r.pos === 3) t.bronze++;
    }
    for (const code of [r.regional_single_record, r.regional_average_record]) if (code) rec.set(code, (rec.get(code) ?? 0) + 1);
  }
  t.records = [...rec.entries()].map(([code, count]) => ({ code, count })).sort((a, b) => RECORD_ORDER.indexOf(a.code) - RECORD_ORDER.indexOf(b.code));
  return t;
}

/** Faits d'histoire de la carte ancienneté, du plus drôle au plus sérieux. */
export type SeniorityFact =
  | { key: 'unborn' | 'notYet'; name: string }
  | { key: 'wr'; value: number; name: string; now: number; nowName: string }
  | { key: 'scene'; year: number; comps: number; people: number; compsNow: number; peopleNow: number }
  | { key: 'newcomer'; share: number }
  | { key: 'wrFell'; value: number; name: string };

export interface Seniority {
  startYear: number;
  /** 1 pour une première saison. */
  seasons: number;
  first: { name: string; date: string } | null;
  facts: SeniorityFact[];
}

/**
 * Années de naissance publiques de recordmen, pour la blague « n'était même
 * pas né ». Xuanyi Geng : né en 2017 (mars selon les sources). On ne l'affiche
 * que pour un début strictement avant cette année.
 */
const BIRTH_YEARS: Record<string, number> = { '2023GENG02': 2017 };

export function computeSeniority(wca: WcaData, stats: YearStatsFile | null, year: number): Seniority | null {
  const wcaId = wca.person.person.wca_id;
  const startYear = Number(wcaId.slice(0, 4));
  if (!Number.isFinite(startYear) || startYear < 1982 || startYear > year) return null;
  const seasons = year - startYear + 1;
  const first = wca.firstCompetition ? { name: wca.firstCompetition.name, date: wca.firstCompetition.date } : null;
  const facts: SeniorityFact[] = [];
  if (stats) {
    const last = stats.wr333[stats.wr333.length - 1];
    // Noms complets des recordmen, nom local compris (« Xuanyi Geng (耿暄一) », « Yu Nakajima (中島悠) »).
    const holder = last ? { name: displayName(last[2]), fullName: last[2], wcaId: last[3], value: last[1], start: Number(last[3].slice(0, 4)) } : null;
    if (holder && holder.wcaId !== wcaId) {
      const born = BIRTH_YEARS[holder.wcaId];
      if (born && startYear < born) facts.push({ key: 'unborn', name: holder.fullName });
      else if (startYear < holder.start) facts.push({ key: 'notYet', name: holder.fullName });
    }
    if (seasons > 1) {
      const then = wrAt(stats, first?.date ?? `${startYear}-01-01`);
      if (then && holder && then.value !== holder.value) facts.push({ key: 'wr', value: then.value, name: then.name, now: holder.value, nowName: holder.fullName });
      const comps = stats.comps_by_year[String(startYear)];
      const people = stats.people_by_year[String(startYear)];
      if (comps && people) facts.push({ key: 'scene', year: startYear, comps, people, compsNow: stats.comps_by_year[String(year)] ?? 0, peopleNow: stats.competitors });
    } else {
      const fresh = stats.start_hist[String(year)];
      if (fresh) facts.push({ key: 'newcomer', share: fresh / stats.competitors });
      const fell = stats.wr333.filter((r) => r[0].startsWith(String(year))).pop();
      if (fell) facts.push({ key: 'wrFell', value: fell[1], name: fell[2] });
    }
  }
  return { startYear, seasons, first, facts: facts.slice(0, 3) };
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
    if (style?.bestEvent?.best?.share != null) {
      // Le récap suit le classement choisi sur « Tes épreuves » : on prépare chaque mode.
      const byMode: RecapTile['byMode'] = {};
      for (const m of RANK_MODES) {
        const b = bestEventFor(style, m);
        const v = m === 'pct' ? b?.best?.share : b ? rankOf(b, m) : null;
        if (b && v != null) byMode[m] = { event: b.event, value: v };
      }
      const country = wca!.person.person.country_iso2;
      wcaTiles.push({ key: 'best', value: style.bestEvent.best.share, event: style.bestEvent.event, byMode, country, continent: wca!.percentiles?.continents?.[country] ?? null });
    }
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
  // Année off, sans timer : les chiffres de la carrière.
  if (!tiles.length && wca) {
    const p = wca.person;
    tiles.push({ key: 'careerComps', value: p.competition_count ?? 0 }, { key: 'careerEvents', value: Object.keys(p.personal_records ?? {}).length });
    tiles.push({ key: 'careerMedals', value: p.medals?.total ?? 0 });
  }
  const n = Math.min(9, tiles.length - (tiles.length % 3));
  return tiles.slice(0, Math.max(n, Math.min(3, tiles.length)));
}

/**
 * Chapitres de la story : on glisse d'une carte à l'autre dans un même
 * chapitre (tes épreuves → tes PR), le cube tourne quand on en change.
 */
const CHAPTERS: Record<CardSpec['id'], string> = {
  intro: 'intro',
  competitions: 'comps',
  seniority: 'comps',
  route: 'comps',
  biggest: 'comps',
  community: 'people',
  staff: 'people',
  events: 'results',
  records: 'results',
  oldestPr: 'results',
  offYear: 'comps',
  jump: 'results',
  highlight: 'results',
  training: 'training',
  invite: 'training',
  when: 'training',
  month: 'training',
  marathon: 'training',
  progress: 'training',
  drills: 'training',
  homeVsComp: 'cross',
  recap: 'recap',
};

export function cardChapter(id: CardSpec['id']): string {
  return CHAPTERS[id];
}
