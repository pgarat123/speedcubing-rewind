import { describe, expect, it } from 'vitest';
import { groupPrs, prStreak } from '../src/story/prGroups';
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

describe('prStreak', () => {
  const visit = (id: string, date: string) => ({ competition: { id, start_date: date } });
  // Dans le désordre : la série suit les dates, pas l'ordre reçu.
  const visits = [visit('C', '2026-03-01'), visit('A', '2026-01-01'), visit('B', '2026-02-01'), visit('D', '2026-04-01'), visit('E', '2026-05-01')];
  const did = (event: string, ...ids: string[]) => ids.map((id) => ({ event_id: event, competition_id: id }));
  const p = (event: string, competitionId: string) => ({ event, competitionId });

  it("compte les compétitions d'affilée avec un PR dans l'épreuve principale", () => {
    // 333 fait à A, B, C, E (pas à D) : PR à B, C, E, donc série de 3 (D ne casse rien).
    const results = [...did('333', 'A', 'B', 'C', 'E'), ...did('222', 'D')];
    const prs = [p('333', 'B'), p('333', 'C'), p('333', 'E'), p('222', 'D')];
    expect(prStreak(prs, results, visits, '333')).toEqual({ scope: 'main', event: '333', count: 3, total: 4 });
  });

  it('se rabat sur toutes les épreuves, puis sur rien', () => {
    const results = did('333', 'A', 'B', 'C', 'D', 'E');
    expect(prStreak([p('333', 'A'), p('222', 'B'), p('pyram', 'C')], results, visits, '333')).toEqual({ scope: 'any', event: null, count: 3, total: 5 });
    expect(prStreak([p('333', 'A'), p('333', 'C')], results, visits, '333')).toBeNull();
  });
});
