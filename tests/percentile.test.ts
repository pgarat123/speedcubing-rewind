import { describe, expect, it } from 'vitest';
import { percentileJumps, topShare, type PercentileTable } from '../src/lib/wca/percentile';
import type { PrBroken } from '../src/lib/wca/season';

// 10 quantiles : 10 % des classés font 1000 ou mieux, 20 % font 1100 ou mieux...
const table: PercentileTable = {
  export_date: '',
  quantiles: 10,
  events: {
    '333': { average: { n: 1000, q: [1000, 1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 1900] } },
    '555': { average: { n: 100, q: [5000, 5200, 5400, 5600, 5800, 6000, 6200, 6400, 6600, 6800] } },
  },
};
const pr = (event: string, previous: number | null, value: number): PrBroken => ({ event, kind: 'average', competitionId: 'C', roundTypeId: 'f', previous, value });

describe('percentiles', () => {
  it('situe un temps dans le classement mondial', () => {
    expect(topShare(table, '333', 'average', 1250)).toBeCloseTo(0.3);
    expect(topShare(table, '333', 'average', 1200)).toBeCloseTo(0.3);
    expect(topShare(table, '333', 'average', 500)).toBeCloseTo(0.1);
    expect(topShare(table, '333', 'average', 9999)).toBe(1);
    expect(topShare(table, '333', 'single', 1000)).toBeNull();
  });

  it('classe les PR par bond de percentile, pas par secondes gagnées', () => {
    // 3x3 : 1.00 s gagnée, de top 70 % à top 20 %. 5x5 : 6 s gagnées, de top 100 % à top 60 %.
    const jumps = percentileJumps(table, [pr('555', 7400, 6000), pr('333', 1650, 1150), pr('333', null, 1950)]);
    expect(jumps.map((j) => j.pr.event)).toEqual(['333', '555', '333']);
    expect(jumps[0]!.gain).toBeCloseTo(0.5);
    expect(jumps[2]!.from).toBeNull();
  });
});
