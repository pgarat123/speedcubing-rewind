import { describe, expect, it } from 'vitest';
import { pickProfile } from '../src/story/profile';
import { biggestCompetition } from '../src/story/build';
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

  it("passe l'organisation de plusieurs compétitions avant tout", () => {
    const staffed = (n: number, delegate = false) => ({ ...wca(3), staff: Array(n).fill({ organizer: true, delegate }) }) as WcaData;
    expect(pickProfile(null, season({}), staffed(3), 2026)).toEqual({ key: 'organizer', reason: { key: 'organizer_organized', values: { count: 3, year: 2026 } } });
    expect(pickProfile(null, season({}), staffed(2, true), 2026).reason!.key).toBe('organizer_both');
    expect(pickProfile(null, season({}), staffed(1), 2026).key).toBe('podiums');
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

describe('biggestCompetition', () => {
  const visit = (id: string, competitors: number) => ({ competition: { id, name: id, competitors, countries: 4 } as never, days: 1 });
  const results = [
    { competition_id: 'Big', event_id: '333', round_type_id: 'f', pos: 7, best: 900 },
    { competition_id: 'Big', event_id: '222', round_type_id: 'c', pos: 3, best: 300 },
    { competition_id: 'Big', event_id: 'pyram', round_type_id: '1', pos: 1, best: 300 },
  ];
  const data = { results } as unknown as WcaData;

  it('prend la plus grande, la meilleure place en finale et la plus petite', () => {
    const b = biggestCompetition(season({ competitions: [visit('Small', 40), visit('Big', 300), visit('Unknown', 0)] }), data)!;
    expect(b.visit.competition.id).toBe('Big');
    expect([b.competitors, b.countries]).toEqual([300, 4]);
    expect(b.best).toEqual({ event: '222', pos: 3, round: 'final' });
    expect(b.smallest).toEqual({ name: 'Small', competitors: 40 });
  });

  it('prend le meilleur tour atteint sans finale', () => {
    const early = { results: [{ competition_id: 'Big', event_id: '333', round_type_id: '1', pos: 120, best: 900 }, { competition_id: 'Big', event_id: '444', round_type_id: 'd', pos: 80, best: 4000 }] } as unknown as WcaData;
    expect(biggestCompetition(season({ competitions: [visit('Small', 40), visit('Big', 300)] }), early)!.best).toEqual({ event: '444', pos: 80, round: 'first' });
  });

  it("ne dit rien avec moins de deux compétitions d'affluence connue", () => {
    expect(biggestCompetition(season({ competitions: [visit('Big', 300), visit('Unknown', 0)] }), data)).toBeNull();
  });
});
