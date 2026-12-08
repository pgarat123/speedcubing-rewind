import { describe, expect, it } from 'vitest';
import { isMinorKind, rankingKind } from '../src/lib/events';
import { computeStyle } from '../src/lib/wca/style';
import { findOldestPr } from '../src/lib/wca/oldestPr';
import { percentileJumps, type PercentileTable } from '../src/lib/wca/percentile';
import type { PrBroken, Season } from '../src/lib/wca/season';
import type { WcaCompetition, WcaPersonResponse, WcaResult } from '../src/lib/wca/types';

/** Classement fictif : 4 points, du top 25 % au top 100 %. */
const table: PercentileTable = {
  export_date: '',
  shares: [0.25, 0.5, 0.75, 1],
  events: {
    '333bf': { single: { n: 100, q: [2000, 4000, 6000, 9000] }, average: { n: 50, q: [2500, 5000, 7000, 10000] } },
    '333': { single: { n: 100, q: [800, 1100, 1500, 2500] }, average: { n: 100, q: [1000, 1300, 1800, 3000] } },
  },
};

describe('blind : le single fait le classement', () => {
  it('règle par épreuve', () => {
    expect(rankingKind('333bf')).toBe('single');
    expect(rankingKind('333mbf')).toBe('single');
    expect(rankingKind('333')).toBe('average');
    expect(isMinorKind('444bf', 'average')).toBe(true);
    expect(isMinorKind('444bf', 'single')).toBe(false);
    expect(isMinorKind('333', 'average')).toBe(false);
  });

  it('« Tes épreuves » classe le 3BLD sur le single, le 3x3 sur la moyenne', () => {
    const comp = { competition: { id: 'A2026', event_ids: ['333', '333bf'] } as unknown as WcaCompetition, days: 1 };
    const person = { personal_records: { '333bf': { single: { best: 3000 }, average: { best: 9500 } }, '333': { single: { best: 900 }, average: { best: 1200 } } } } as unknown as WcaPersonResponse;
    const results = [{ competition_id: 'A2026', event_id: '333' }, { competition_id: 'A2026', event_id: '333bf' }] as WcaResult[];
    const s = computeStyle({ competitions: [comp] } as unknown as Season, results, person, table)!;
    expect(s.events.find((e) => e.event === '333bf')!.best).toMatchObject({ kind: 'single', value: 3000 });
    expect(s.events.find((e) => e.event === '333')!.best).toMatchObject({ kind: 'average', value: 1200 });
  });

  it('« Plus grosse progression » ignore les moyennes de blind', () => {
    const pr = (event: string, kind: 'single' | 'average', previous: number, value: number) => ({ event, kind, previous, value, competitionId: 'A2026', roundTypeId: 'f' }) as PrBroken;
    const jumps = percentileJumps(table, [pr('333bf', 'average', 10000, 2400), pr('333', 'single', 2400, 1000)]);
    expect(jumps.map((j) => `${j.pr.event} ${j.pr.kind}`)).toEqual(['333 single']);
  });

  it('« PR le plus solide » ne retient pas une vieille moyenne de blind', () => {
    const r = (competition_id: string, event_id: string, best: number, average: number) => ({ competition_id, event_id, best, average }) as WcaResult;
    const results = [r('A2015', '333bf', 6000, 8000), r('B2020', '333bf', 4000, 9000), r('C2022', '333', 900, 1100)];
    const prs = { '333bf': { single: { best: 4000 }, average: { best: 8000 } }, '333': { single: { best: 900 }, average: { best: 1100 } } } as unknown as WcaPersonResponse['personal_records'];
    expect(findOldestPr(results, prs, 2026)).toMatchObject({ event: '333bf', kind: 'single', competitionId: 'B2020' });
  });
});
