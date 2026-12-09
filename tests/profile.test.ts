import { describe, expect, it } from 'vitest';
import { pickProfile, standoutEvents } from '../src/story/profile';
import { biggestCompetition } from '../src/story/build';
import type { Season } from '../src/lib/wca/season';
import type { WcaData } from '../src/lib/wca/load';
import type { TrainingStats } from '../src/lib/stats/training';
import type { Style } from '../src/lib/wca/style';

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
    // Un seul pays : la phrase parle des km (« 7 200 km parcourus »), pas de « 1 pays ».
    expect(pickProfile(null, season({ travelKm: 7200 }), wca(0), 2026)).toEqual({ key: 'globetrotter', reason: { key: 'globetrotterKm', values: { km: 7200, countries: 1 } }, also: [] });
    expect(pickProfile(null, season({ travelKm: 7200, countries: ['FR', 'BE'] }), wca(0), 2026).reason).toEqual({ key: 'globetrotter', values: { km: 7200, countries: 2 } });
    expect(pickProfile(null, season({ prs: Array(20).fill({}) }), wca(0), 2026).key).toBe('prMachine');
    expect(pickProfile(null, season({ events: Array(9).fill({}) }), wca(0), 2026).key).toBe('allRounder');
  });

  it("place l'organisation après les traits de compétiteur, et cite les autres traits", () => {
    const staffed = (wins: number, n: number, delegate = false) => ({ ...wca(wins), staff: Array(n).fill({ organizer: true, delegate }) }) as WcaData;
    expect(pickProfile(null, season({}), staffed(0, 3), 2026)).toEqual({ key: 'organizer', reason: { key: 'organizer_organized', values: { count: 3, year: 2026 } }, also: [] });
    expect(pickProfile(null, season({}), staffed(0, 2, true), 2026).reason!.key).toBe('organizer_both');
    const p = pickProfile(null, season({ prs: Array(20).fill({}) }), staffed(3, 3), 2026);
    expect([p.key, p.also.map((a) => a.key)]).toEqual(['podiums', ['prMachine', 'organizer']]);
  });

  it('met une épreuve du top 0,1 % mondial avant tout', () => {
    const style = { kind: 'allRounder', distinct: 12, events: [], bestEvent: { event: '333fm', best: { kind: 'average', value: 2200, share: 0.0008 } } } as unknown as Style;
    const p = pickProfile(null, season({}), wca(5), 2026, style);
    expect(p).toEqual({ key: 'elite', reason: { key: 'elite', values: { event: '333fm', share: 0.0008 } }, also: [{ key: 'podiums', event: undefined }, { key: 'allRounder', event: undefined }] });
  });

  it('spécialiste quand une ou deux épreuves hors 3x3 sortent du lot', () => {
    const ev = (event: string, share: number) => ({ event, best: { share } });
    const mk = (...events: ReturnType<typeof ev>[]) => ({ kind: 'allRounder', distinct: 14, events, bestEvent: events[0] }) as unknown as Style;
    // Profil type Julien Blin : skewb et 3BLD loin devant son 3x3.
    const julien = mk(ev('skewb', 0.042), ev('333bf', 0.047), ev('333', 0.11), ev('333mbf', 0.13), ev('222', 0.15));
    expect(standoutEvents(julien)).toEqual([{ event: 'skewb', share: 0.042 }, { event: '333bf', share: 0.047 }]);
    const p = pickProfile(null, season({}), wca(0), 2026, julien);
    expect(p.key).toBe('specialist');
    expect(p.reason).toEqual({ key: 'specialistDuo', values: { event: 'skewb', event2: '333bf', share: 0.042 } });
    expect(p.also[0]?.key).toBe('allRounder');
    // 3x3 presque aussi bon : rien ne se détache.
    expect(standoutEvents(mk(ev('skewb', 0.04), ev('333', 0.06)))).toBeNull();
    // Trois épreuves au même niveau : all-rounder, pas spécialiste.
    expect(standoutEvents(mk(ev('skewb', 0.04), ev('333bf', 0.05), ev('pyram', 0.055), ev('333', 0.2)))).toBeNull();
    // Pas assez fort.
    expect(standoutEvents(mk(ev('skewb', 0.15), ev('333', 0.5)))).toBeNull();
  });

  it('se rabat sur l\'entraînement puis sur le volume de compétitions', () => {
    expect(pickProfile(training({ hours: 33 }), season({}), wca(0), 2026).key).toBe('grinder_night');
    expect(pickProfile(null, season({ competitions: Array.from({ length: 9 }, (_, i) => comp(`C${i}`)) }), wca(0), 2026).key).toBe('compAddict');
    expect(pickProfile(training({ drills: 800 }), null, null, 2026).key).toBe('drillAddict');
    expect(pickProfile(training({ period: 'morning' }), null, null, 2026)).toEqual({ key: 'period_morning', reason: { key: 'period', values: { share: 0.2 } }, also: [] });
    expect(pickProfile(null, season({}), wca(0), 2026).key).toBe('rising');
    expect(pickProfile(null, null, null, 2026)).toEqual({ key: 'chill', reason: null, also: [] });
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
