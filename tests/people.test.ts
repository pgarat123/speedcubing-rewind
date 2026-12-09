import { describe, expect, it } from 'vitest';
import { computeCommunity, displayName, type CompetitorRow } from '../src/lib/wca/community';
import { compareCompetitions, wrAt, type YearStatsFile } from '../src/lib/wca/yearStats';
import { computeSeniority, tallyOf } from '../src/story/build';
import type { WcaData } from '../src/lib/wca/load';
import type { Season } from '../src/lib/wca/season';

const row = (id: string, name = id, country = 'FR'): CompetitorRow => [id, name, country];

describe('communauté', () => {
  const me = '2020MOIM01';
  const lists = [
    [row(me), row('A'), row('B', 'Bea', 'BE'), row('C')],
    [row(me), row('A'), row('B', 'Bea', 'BE'), row('D', 'Dan', 'DE')],
    [row(me), row('A'), row('E')],
  ];

  it('compte les cubeurs croisés, sans soi-même, et leurs pays', () => {
    const c = computeCommunity(lists, me)!;
    expect(c.met).toBe(5);
    expect(c.countries).toBe(3);
    expect(c.repeat).toBe(2);
  });

  it('classe les partenaires par compétitions partagées', () => {
    const c = computeCommunity(lists, me)!;
    expect(c.partners.map((p) => [p.wcaId, p.shared])).toEqual([
      ['A', 3],
      ['B', 2],
    ]);
    expect(c.always.map((p) => p.wcaId)).toEqual(['A']);
  });

  it('ignore les compétitions sans liste et ne cite « toujours là » qu’à partir de 3', () => {
    const c = computeCommunity([lists[0]!, [], lists[1]!], me)!;
    expect(c.competitions).toBe(2);
    expect(c.always).toEqual([]);
    expect(computeCommunity([[], []], me)).toBeNull();
  });

  it('retire le nom local entre parenthèses', () => {
    expect(displayName('Xuanyi Geng (耿暄一)')).toBe('Xuanyi Geng');
    expect(displayName('Adrien Neveu')).toBe('Adrien Neveu');
  });
});

const stats: YearStatsFile = {
  export_date: '',
  year: 2026,
  competitors: 10,
  // 5 compétiteurs à 1 compétition, 3 à 2, 2 à 10.
  comps_hist: { '1': 5, '2': 3, '10': 2 },
  // 4 débutants 2026, 4 depuis 2024, 2 depuis 2015.
  start_hist: { '2015': 2, '2024': 4, '2026': 4 },
  comps_by_year: { '2015': 400, '2026': 2700 },
  people_by_year: { '2015': 20000, '2026': 60000 },
  wr333: [
    ['2013-03-03', 563, 'Mats Valk', '2007VALK01'],
    ['2015-04-25', 558, 'Collin Burns', '2009BURN01'],
    ['2026-10-05', 251, 'Xuanyi Geng (耿暄一)', '2023GENG02'],
  ],
};

describe('repères de l’année', () => {
  it('compare le nombre de compétitions aux compétiteurs de l’année', () => {
    const c = compareCompetitions(stats, 2);
    expect(c.mean).toBeCloseTo(3.1);
    expect(c.below).toBeCloseTo(0.5);
    expect(compareCompetitions(stats, 1).same).toBeCloseTo(0.5);
  });

  it('retrouve le record du monde en vigueur à une date', () => {
    expect(wrAt(stats, '2015-01-10')?.name).toBe('Mats Valk');
    expect(wrAt(stats, '2015-04-25')?.value).toBe(558);
    expect(wrAt(stats, '2010-01-01')).toBeNull();
  });
});

const person = (wcaId: string) => ({ person: { person: { wca_id: wcaId } }, results: [], competitions: new Map() }) as unknown as WcaData;

describe('carte ancienneté', () => {
  it('blague du recordman pas encore né pour un début avant 2017', () => {
    const s = computeSeniority({ ...person('2015DUPO01'), firstCompetition: { id: 'X', name: 'X', date: '2015-01-10' } }, stats, 2026)!;
    expect(s.seasons).toBe(12);
    expect(s.facts.map((f) => f.key)).toEqual(['unborn', 'wr', 'scene']);
    expect(s.facts[0]).toEqual({ key: 'unborn', name: 'Xuanyi Geng (耿暄一)' });
    expect(s.facts[1]).toMatchObject({ value: 563, name: 'Mats Valk', now: 251 });
  });

  it('« pas encore de compétition » entre 2017 et ses débuts, rien après', () => {
    expect(computeSeniority(person('2019ABCD01'), stats, 2026)!.facts[0]!.key).toBe('notYet');
    expect(computeSeniority(person('2024ABCD01'), stats, 2026)!.facts.some((f) => f.key === 'notYet' || f.key === 'unborn')).toBe(false);
  });

  it('première saison : part des débutants et record tombé dans l’année', () => {
    const s = computeSeniority(person('2026NEWB01'), stats, 2026)!;
    expect(s.seasons).toBe(1);
    expect(s.facts.map((f) => f.key)).toEqual(['newcomer', 'wrFell']);
  });

  it('pas de blague sur soi-même pour le recordman', () => {
    const s = computeSeniority(person('2023GENG02'), stats, 2026)!;
    expect(s.facts.some((f) => f.key === 'unborn' || f.key === 'notYet')).toBe(false);
  });
});

describe('bilan du moment fort', () => {
  it('compte les podiums en finale et les records de l’année', () => {
    const res = (o: object) => ({ competition_id: 'A2026', round_type_id: 'f', pos: 1, best: 500, regional_single_record: null, regional_average_record: null, ...o });
    const wca = {
      results: [
        res({}),
        res({ pos: 2 }),
        res({ round_type_id: '1', pos: 1 }),
        res({ pos: 3, regional_single_record: 'NR', regional_average_record: 'ER' }),
        res({ competition_id: 'B2025', regional_single_record: 'WR' }),
      ],
    } as unknown as WcaData;
    const season = { competitions: [{ competition: { id: 'A2026' } }] } as unknown as Season;
    expect(tallyOf(season, wca)).toEqual({ gold: 1, silver: 1, bronze: 1, records: [{ code: 'ER', count: 1 }, { code: 'NR', count: 1 }] });
  });
});

describe('liste « Bonus »', async () => {
  const { lowerFirst } = await import('../src/story/cards/recap');
  it('garde les sigles en majuscules', () => {
    expect(lowerFirst('PR machine')).toBe('PR machine');
    expect(lowerFirst('Machine à PR')).toBe('machine à PR');
    expect(lowerFirst('Pilier de la communauté')).toBe('pilier de la communauté');
  });
});

describe('lien partageable', async () => {
  const { SHARED_PATH } = await import('../src/state/app');
  it('reconnaît un WCA ID dans le chemin, en majuscules ou non', () => {
    expect(SHARED_PATH.exec('/2009ZEMD01')?.[1]).toBe('2009ZEMD01');
    expect(SHARED_PATH.exec('/2009zemd01/')?.[1]).toBe('2009zemd01');
    expect(SHARED_PATH.test('/callback')).toBe(false);
    expect(SHARED_PATH.test('/2009ZEMD01/x')).toBe(false);
  });
});

describe('chapitres de la story', async () => {
  const { cardChapter } = await import('../src/story/build');
  it('glisse entre cartes liées, change de chapitre ailleurs', () => {
    expect(cardChapter('events')).toBe(cardChapter('records'));
    expect(cardChapter('records')).toBe(cardChapter('jump'));
    expect(cardChapter('training')).toBe(cardChapter('marathon'));
    expect(cardChapter('highlight')).not.toBe(cardChapter('training'));
    expect(cardChapter('intro')).not.toBe(cardChapter('competitions'));
  });
});

describe('PR le plus ancien', async () => {
  const { findOldestPr } = await import('../src/lib/wca/oldestPr');
  const { yearsSince, monthsSince } = await import('../src/story/cards/people');
  const r = (competition_id: string, event_id: string, best: number, average = -1) => ({ competition_id, event_id, best, average }) as never;
  const results = [r('A2019', '333', 900, 1100), r('A2019', 'minx', 6000, 7000), r('B2023', '333', 800, 1000), r('C2026', 'minx', 6200, 7100), r('C2026', '333', 850, 1050)];
  const prs = { '333': { single: { best: 800 }, average: { best: 1000 } }, minx: { single: { best: 6000 }, average: { best: 7000 } }, magic: { single: { best: 100 } } } as never;

  it('prend le PR établi le plus tôt, hors épreuves retirées', () => {
    const o = findOldestPr(results, prs, 2026)!;
    expect(o).toMatchObject({ event: 'minx', kind: 'single', value: 6000, competitionId: 'A2019', thisYearBest: 6200 });
  });

  it('compte les années et les mois pleins', () => {
    const now = new Date('2026-12-08T12:00:00Z');
    expect(yearsSince('2019-03-12', now)).toBe(7);
    expect(yearsSince('2025-12-20', now)).toBe(0);
    expect(monthsSince('2025-12-20', now)).toBe(11);
  });
});

describe('année off (profil WCA sans compétition dans l’année)', async () => {
  const { buildStory } = await import('../src/story/build');
  it('raconte la carrière : carte année off, PR le plus solide, récap en chiffres de carrière', () => {
    const wca = {
      person: { person: { wca_id: '2007VALK01', name: 'Mats Valk' }, competition_count: 158, medals: { total: 120 }, records: { total: 9 }, personal_records: { '333': {}, '444': {}, '555': {} } },
      results: [],
      competitions: new Map(),
      staff: [],
      lastCompetition: { id: 'X2024', name: 'X 2024', date: '2024-05-12' },
      oldestPr: { event: '333', kind: 'single', value: 455, competitionId: 'Z2016', thisYearBest: null, competition: { id: 'Z2016', name: 'Z 2016', date: '2016-11-05' } },
    } as unknown as WcaData;
    const cards = buildStory({ name: 'Mats', wca, season: null, training: null, cross: null, home: null, mainEvent: '333', year: 2026 });
    expect(cards.map((c) => c.id)).toEqual(['intro', 'offYear', 'oldestPr', 'recap']);
    expect(cards[0]).toMatchObject({ offYear: true });
    const recap = cards.at(-1) as Extract<(typeof cards)[number], { id: 'recap' }>;
    expect(recap.tiles.map((t) => [t.key, t.value])).toEqual([['careerComps', 158], ['careerEvents', 3], ['careerMedals', 120]]);
  });
});

describe('noms des recordmen', () => {
  it('garde le nom local (« Yu Nakajima (中島悠) »)', () => {
    const s2: YearStatsFile = { ...stats, wr333: [['2007-10-28', 772, 'Yu Nakajima (中島悠)', '2006NAKA01'], ...stats.wr333] };
    const s = computeSeniority({ ...person('2007DUPO01'), firstCompetition: { id: 'X', name: 'X', date: '2008-03-01' } }, s2, 2026)!;
    expect(s.facts.find((f) => f.key === 'wr')).toMatchObject({ name: 'Yu Nakajima (中島悠)' });
    const fresh = computeSeniority(person('2026NEWB01'), stats, 2026)!;
    expect(fresh.facts.find((f) => f.key === 'wrFell')).toMatchObject({ name: 'Xuanyi Geng (耿暄一)' });
  });
});
