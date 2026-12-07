import { describe, expect, it } from 'vitest';
import { computeStyle } from '../src/lib/wca/style';
import type { Season } from '../src/lib/wca/season';
import type { WcaCompetition, WcaPersonResponse, WcaResult } from '../src/lib/wca/types';
import type { PercentileTable } from '../src/lib/wca/percentile';

const comp = (id: string, events: string[]) => ({ competition: { id, event_ids: events } as unknown as WcaCompetition, days: 1 });
const res = (competition_id: string, event_id: string) => ({ competition_id, event_id }) as WcaResult;
const season = (comps: ReturnType<typeof comp>[]) => ({ competitions: comps }) as unknown as Season;
const ALL = ['333', '222', '444', '555', '333oh', 'pyram', 'skewb', 'clock', '333bf', 'minx'];

describe('computeStyle', () => {
  it('repère un spécialiste qui ne fait que le 3x3', () => {
    const s = computeStyle(season([comp('A', ALL), comp('B', ALL)]), [res('A', '333'), res('B', '333')], null, null)!;
    expect(s).toMatchObject({ kind: 'specialist', distinct: 1, topEvent: '333', avgEntered: 1, avgOffered: 10 });
    expect(s.rate).toBeCloseTo(0.1);
  });

  it('repère un polyvalent : beaucoup d\'épreuves et la plupart de celles proposées', () => {
    const ev = ['333', '222', '444', '555', '333oh', 'pyram', 'skewb', 'minx'];
    const results = ev.flatMap((e) => [res('A', e), res('B', e)]);
    const s = computeStyle(season([comp('A', [...ev, 'sq1']), comp('B', ev)]), results, null, null)!;
    expect(s.kind).toBe('allRounder');
    expect(s.rate).toBeCloseTo(16 / 17);
  });

  it("10 épreuves en n'en faisant que la moitié à chaque compétition : équilibré", () => {
    const ev = ['333', '222', '444', '555', '666', '777', '333oh', 'pyram', 'skewb', 'minx'];
    const results = [...ev.slice(0, 5).map((e) => res('A', e)), ...ev.slice(5).map((e) => res('B', e))];
    const s = computeStyle(season([comp('A', ev), comp('B', ev)]), results, null, null)!;
    expect(s.distinct).toBe(10);
    expect(s.kind).toBe('balanced');
  });

  it('trouve la meilleure épreuve au classement mondial', () => {
    const person = { personal_records: { '333': { average: { best: 1400 } }, '333bf': { single: { best: 3000 } } } } as unknown as WcaPersonResponse;
    const table: PercentileTable = { export_date: '', shares: [0.02, 0.5, 1], events: { '333': { average: { n: 3, q: [800, 1300, 3000] } }, '333bf': { single: { n: 3, q: [2500, 6000, 20000] } } } };
    const s = computeStyle(season([comp('A', ['333', '333bf', '222', '444'])]), [res('A', '333'), res('A', '333bf'), res('A', '222')], person, table)!;
    expect(s.kind).toBe('balanced');
    expect(s.bestEvent).toMatchObject({ event: '333bf', best: { kind: 'single', share: 0.02 } });
    expect(s.events.map((e) => e.event)).toEqual(['333bf', '333', '222']);
  });
});
