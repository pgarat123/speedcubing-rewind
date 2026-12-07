import { describe, expect, it } from 'vitest';
import { pickProfile } from '../src/story/profile';
import type { Season } from '../src/lib/wca/season';
import type { WcaData } from '../src/lib/wca/load';
import type { TrainingStats } from '../src/lib/stats/training';

const comp = (id: string) => ({ competition: { id } as never, days: 1 });
const season = (o: Partial<Season>): Season =>
  ({ competitions: [comp('A')], countries: ['FR'], travelKm: 100, prs: [], events: [{ event: '333', attempts: 5, dnf: 0 }], ...o }) as Season;
const wca = (wins: number): WcaData =>
  ({ results: Array.from({ length: wins }, () => ({ competition_id: 'A', round_type_id: 'f', pos: 1, best: 1000 })) }) as unknown as WcaData;
const training = (o: { hours?: number; drills?: number; total?: number; period?: 'night' | 'morning' }): TrainingStats =>
  ({
    totalSolves: o.total ?? 1000,
    drillSolves: o.drills ?? 0,
    practiceMs: (o.hours ?? 5) * 3.6e6,
    activity: { dominantPeriod: o.period ?? 'night', periodShare: { night: 0.6, morning: 0.2, afternoon: 0.1, evening: 0.1 } },
  }) as unknown as TrainingStats;

describe('pickProfile', () => {
  it('met en avant le trait le plus rare', () => {
    expect(pickProfile(null, season({}), wca(3), 2026).key).toBe('podiums');
    expect(pickProfile(null, season({ travelKm: 7200 }), wca(0), 2026)).toEqual({ key: 'globetrotter', reason: { key: 'globetrotter', values: { km: 7200, countries: 1 } } });
    expect(pickProfile(null, season({ prs: Array(20).fill({}) }), wca(0), 2026).key).toBe('prMachine');
    expect(pickProfile(null, season({ events: Array(9).fill({}) }), wca(0), 2026).key).toBe('allRounder');
  });

  it('se rabat sur l\'entraînement puis sur le volume de compétitions', () => {
    expect(pickProfile(training({ hours: 33 }), season({}), wca(0), 2026).key).toBe('grinder_night');
    expect(pickProfile(null, season({ competitions: Array.from({ length: 9 }, (_, i) => comp(`C${i}`)) }), wca(0), 2026).key).toBe('compAddict');
    expect(pickProfile(training({ drills: 800 }), null, null, 2026).key).toBe('drillAddict');
    expect(pickProfile(training({ period: 'morning' }), null, null, 2026)).toEqual({ key: 'period_morning', reason: { key: 'period', values: { share: 0.2 } } });
    expect(pickProfile(null, season({}), wca(0), 2026).key).toBe('rising');
    expect(pickProfile(null, null, null, 2026)).toEqual({ key: 'chill', reason: null });
  });
});
