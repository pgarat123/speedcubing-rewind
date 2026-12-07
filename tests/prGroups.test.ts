import { describe, expect, it } from 'vitest';
import { groupPrs, prComment } from '../src/story/prGroups';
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

describe('prComment', () => {
  const prs = [
    pr('222', 'single', 408, 300),
    pr('333', 'average', 1392, 1340),
    pr('222', 'single', 300, 253),
    pr('333', 'average', 1340, 1248),
    pr('pyram', 'single', null, 512),
  ];
  const jump = (event: string, kind: 'single' | 'average', from: number | null, to: number) => ({ pr: { event, kind }, from, to, gain: from === null || from <= to ? 0 : (from - to) / from });

  it("parle d'abord de l'épreuve principale, moyenne en priorité", () => {
    expect(prComment(groupPrs(prs, '333'), '333', [])).toEqual({ key: 'main', event: '333', kind: 'average', from: 1392, to: 1248 });
    expect(prComment(groupPrs(prs, 'pyram'), 'pyram', [])).toEqual({ key: 'mainFirst', event: 'pyram' });
  });

  it('sinon la plus grosse progression mondiale, puis le plus de PR', () => {
    const jumps = [jump('222', 'single', 0.4, 0.2), jump('333', 'average', 0.3, 0.25)];
    expect(prComment(groupPrs(prs), 'sq1', jumps)).toEqual({ key: 'progress', event: '222', kind: 'single', from: 0.4, to: 0.2 });
    // Progression trop faible : on retombe sur l'épreuve aux PR les plus nombreux, si elle est seule en tête.
    expect(prComment(groupPrs(prs), 'sq1', [jump('222', 'single', 0.4, 0.35)])).toBeNull();
    expect(prComment(groupPrs([...prs, pr('222', 'single', 253, 240)]), 'sq1', [])).toEqual({ key: 'most', event: '222', count: 3 });
  });
});
