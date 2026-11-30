import { describe, expect, it } from 'vitest';
import { competitionYear, loadWcaData } from '../src/lib/wca/load';
import type { WcaClient } from '../src/lib/wca/client';
import type { WcaCompetition, WcaResult } from '../src/lib/wca/types';

const result = (competition_id: string): WcaResult => ({
  id: 1, competition_id, event_id: '333', round_type_id: 'f', pos: 1, best: 1000, average: 1100, attempts: [], regional_single_record: null, regional_average_record: null,
});

describe('loadWcaData', () => {
  it('ne demande que les compétitions de l\'année et après', async () => {
    const asked: string[] = [];
    const client = {
      person: async () => ({}) as never,
      results: async () => ['Old2019', 'Prev2025', 'Gan2026', 'Gan2026', 'Weird'].map(result),
      competition: async (id: string) => {
        asked.push(id);
        return { id, start_date: '2026-05-01' } as WcaCompetition;
      },
    } as unknown as WcaClient;
    const progress: [number, number][] = [];
    const data = await loadWcaData(client, 'X', 2026, (d, t) => progress.push([d, t]));
    expect(asked.sort()).toEqual(['Gan2026', 'Weird']);
    expect(data.competitions.get('Prev2025')?.start_date).toBe('2025-01-01');
    expect(data.competitions.size).toBe(4);
    expect(progress.at(-1)).toEqual([2, 2]);
  });

  it('prend les compétitions de l\'année dans le catalogue sans appeler l\'API', async () => {
    const asked: string[] = [];
    const client = {
      person: async () => ({}) as never,
      results: async () => ['Gan2026', 'New2026'].map(result),
      competition: async (id: string) => {
        asked.push(id);
        return { id, start_date: '2026-11-28' } as WcaCompetition;
      },
    } as unknown as WcaClient;
    const catalog = new Map([['Gan2026', { id: 'Gan2026', city: 'Gan', start_date: '2026-10-03' } as WcaCompetition]]);
    const data = await loadWcaData(client, 'X', 2026, undefined, catalog);
    expect(asked).toEqual(['New2026']);
    expect(data.competitions.get('Gan2026')?.city).toBe('Gan');
  });

  it('lit l\'année à la fin de l\'identifiant', () => {
    expect(competitionYear('FrenchChampionship2026')).toBe(2026);
    expect(competitionYear('Weird')).toBeNull();
    expect(competitionYear('Cube1234')).toBeNull();
  });
});
