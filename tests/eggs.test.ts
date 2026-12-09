import { describe, expect, it } from 'vitest';
import { competitionMilestone, firstFunny, funnyTime, isRoundSeniority } from '../src/story/eggs';

describe('temps rigolos', () => {
  it('reconnaît 6.7, 4.04, les suites, les sub de justesse et les comptes ronds', () => {
    expect(funnyTime(670)?.kind).toBe('sixSeven');
    expect(funnyTime(678)?.kind).toBe('sixSeven');
    expect(funnyTime(1267)?.kind).toBe('sixSeven');
    expect(funnyTime(404)?.kind).toBe('notFound');
    expect(funnyTime(1234)).toEqual({ kind: 'sequence', digits: '1, 2, 3, 4' });
    expect(funnyTime(8345)).toEqual({ kind: 'sequence', digits: '1, 2, 3, 4, 5' });
    expect(funnyTime(999)).toEqual({ kind: 'justSub', sub: 10, margin: 1 });
    expect(funnyTime(5998)).toEqual({ kind: 'justSub', sub: 60, margin: 2 });
    expect(funnyTime(1000)?.kind).toBe('round');
    expect(funnyTime(59900)?.kind).toBe('round');
    // 10 minutes et plus : la WCA arrondit à la seconde, ce n'est jamais une coïncidence (17:25.00 en 4BLD).
    expect(funnyTime(60000)).toBeNull();
    expect(funnyTime(104500)).toBeNull();
    expect(funnyTime(1013)).toBeNull();
    expect(funnyTime(-1)).toBeNull();
  });

  it('ignore le FMC et le multi-blind, prend le premier temps rigolo', () => {
    const items = [{ event: '333fm', value: 2400 }, { event: '333', value: 1012 }, { event: '222', value: 404 }, { event: '333', value: 999 }];
    expect(firstFunny(items)).toMatchObject({ event: '222', funny: { kind: 'notFound' } });
  });
});

describe('paliers', () => {
  it('100e compétition franchie dans l’année, avec sa place', () => {
    expect(competitionMilestone(104, 14)).toEqual({ count: 100, index: 9 });
    expect(competitionMilestone(40, 5)).toBeNull();
    expect(competitionMilestone(26, 3)).toEqual({ count: 25, index: 1 });
  });

  it('ancienneté ronde', () => {
    expect([4, 5, 10, 12, 15].map(isRoundSeniority)).toEqual([false, true, true, false, true]);
  });
});

describe('sub au-delà d’une minute', async () => {
  const { subLabel, funnyTime } = await import('../src/story/eggs');
  it('dit « sub-1:31 » et pas « sub-91 »', () => {
    expect(funnyTime(9099)).toEqual({ kind: 'justSub', sub: 91, margin: 1 });
    expect(subLabel(91)).toBe('1:31');
    expect(subLabel(60)).toBe('1:00');
    expect(subLabel(10)).toBe('10');
  });
});
