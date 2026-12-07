import { describe, expect, it } from 'vitest';
import { groupPrs } from '../src/story/prGroups';
import type { PrBroken } from '../src/lib/wca/season';

const pr = (event: string, kind: 'single' | 'average', previous: number | null, value: number): PrBroken => ({ event, kind, previous, value, competitionId: 'C', roundTypeId: 'f' });

describe('groupPrs', () => {
  const prs = [
    pr('222', 'single', 408, 300),
    pr('333', 'average', 1392, 1340),
    pr('222', 'single', 300, 253),
    pr('333', 'single', 962, 890),
    pr('333', 'average', 1340, 1248),
    pr('pyram', 'single', null, 512),
  ];

  it('regroupe par épreuve et enchaîne les améliorations', () => {
    const g = groupPrs(prs);
    expect(g.map((x) => [x.event, x.count])).toEqual([['333', 3], ['222', 2], ['pyram', 1]]);
    expect(g[0]!.chains).toEqual([
      { kind: 'single', start: 962, steps: [890] },
      { kind: 'average', start: 1392, steps: [1340, 1248] },
    ]);
    expect(g[1]!.chains[0]).toEqual({ kind: 'single', start: 408, steps: [300, 253] });
    expect(g[2]!.chains[0]!.start).toBeNull();
  });

  it('met l\'épreuve principale en tête', () => {
    expect(groupPrs(prs, 'pyram')[0]!.event).toBe('pyram');
  });
});
