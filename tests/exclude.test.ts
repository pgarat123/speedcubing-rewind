import { describe, expect, it } from 'vitest';
import { applyExclusions, liveSummary, solveKey } from '../src/lib/timer/exclude';
import type { Solve, TimerExport } from '../src/lib/timer/types';

const solve = (rawMs: number, iso: string): Solve => ({ rawMs, penalty: 'none', timestamp: Date.parse(iso) });
const session = { id: 'a', name: 'Main', scrambleType: '333', rank: 1, solves: [solve(120, '2026-03-01T10:00:00Z'), solve(12000, '2026-03-01T10:01:00Z'), solve(14000, '2026-03-01T10:02:00Z'), solve(13000, '2025-12-01T10:00:00Z')] };
const data: TimerExport = { source: 'cstimer', sessions: [session] };

describe('retraits à la main', () => {
  it('retire les solves choisis de l\'export', () => {
    const out = applyExclusions(data, { a: [solveKey(session.solves[0]!)] });
    expect(out.sessions[0]!.solves.map((s) => s.rawMs)).toEqual([12000, 14000, 13000]);
    expect(applyExclusions(data, {})).toBe(data);
  });

  it('recalcule le résumé de l\'année', () => {
    expect(liveSummary(session, 2026)).toEqual({ solves: 3, meanMs: (120 + 12000 + 14000) / 3, bestMs: 120, removed: 0, otherYears: 1 });
    expect(liveSummary(session, 2026, [solveKey(session.solves[0]!)])).toEqual({ solves: 2, meanMs: 13000, bestMs: 12000, removed: 1, otherYears: 1 });
  });
});
