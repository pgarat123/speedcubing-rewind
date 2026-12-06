import { describe, expect, it } from 'vitest';
import { percentileJumps, topShare, type PercentileTable } from '../src/lib/wca/percentile';
import type { PrBroken } from '../src/lib/wca/season';

// Parts 0,1 %, 0,2 %, 1 %, 10 %, 40 %, 80 %, 100 % du classement.
const shares = [0.001, 0.002, 0.01, 0.1, 0.4, 0.8, 1];
const table: PercentileTable = {
  export_date: '',
  shares,
  events: {
    '555': { average: { n: 40000, q: [4800, 5000, 5600, 7000, 9000, 12000, 30000] } },
    '222': { average: { n: 190000, q: [150, 170, 220, 380, 1000, 1800, 6000] } },
  },
};
const pr = (event: string, previous: number | null, value: number): PrBroken => ({ event, kind: 'average', competitionId: 'C', roundTypeId: 'f', previous, value });

describe('percentiles', () => {
  it('situe un temps dans le classement mondial, finement au sommet', () => {
    expect(topShare(table, '555', 'average', 5000)).toBe(0.002);
    expect(topShare(table, '555', 'average', 4900)).toBe(0.001);
    expect(topShare(table, '555', 'average', 4000)).toBeLessThan(0.001);
    expect(topShare(table, '222', 'average', 1000)).toBe(0.4);
    expect(topShare(table, '222', 'average', 99999)).toBe(1);
    expect(topShare(table, '555', 'single', 5000)).toBeNull();
  });

  it('pèse pareil un world class et un débutant qui dépassent la moitié des gens devant eux', () => {
    // 5x5 world class : 50.00 → 48.00, du top 0,2 % au top 0,1 %.
    // 2x2 débutant : 18.00 → 10.00, du top 80 % au top 40 %.
    const [a, b] = percentileJumps(table, [pr('222', 1800, 1000), pr('555', 5000, 4800)]);
    expect(a!.gain).toBeCloseTo(0.5);
    expect(b!.gain).toBeCloseTo(0.5);
  });

  it('classe les PR par part dépassée, premiers résultats en dernier', () => {
    const jumps = percentileJumps(table, [pr('222', 1800, 1000), pr('555', 7000, 5000), pr('222', null, 380)]);
    // 5x5 : du top 10 % au top 0,2 % = 98 % dépassés.
    expect(jumps.map((j) => j.pr.event)).toEqual(['555', '222', '222']);
    expect(jumps[0]!.gain).toBeCloseTo(0.98);
    expect(jumps[2]!.from).toBeNull();
  });
});
