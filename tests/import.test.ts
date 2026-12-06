import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { guessSession } from '../src/lib/timer/classify';
import { TimerParseError } from '../src/lib/timer/cstimer';
import { parseTimerExport } from '../src/lib/timer/import';
import { parseDuration, parseTimestamp } from '../src/lib/timer/others';
import { effectiveMs } from '../src/lib/timer/types';

const ts = (iso: string) => Date.parse(iso);

describe('détection du format', () => {
  it('reconnaît toujours csTimer', () => {
    const text = readFileSync(new URL('./fixtures/cstimer-sample.json', import.meta.url), 'utf8');
    expect(parseTimerExport(text).source).toBe('cstimer');
  });

  it('refuse un fichier inconnu ou sans dates', () => {
    expect(() => parseTimerExport('{"hello": 1}')).toThrow(TimerParseError);
    expect(() => parseTimerExport('bonjour\nle monde')).toThrow(/non reconnu/);
    expect(() => parseTimerExport('Time;Scramble\n12.34;R U')).toThrow(/pas datés/);
  });
});

describe('Twisty Timer', () => {
  const csv = [
    '"Puzzle";"Category";"Time(millis)";"Date(millis)";"Scramble";"Penalty";"Comment"',
    `"333";"Normal";"12340";"${ts('2026-03-01T20:00:00Z')}";"R U R'";"0";""`,
    `"333";"Normal";"15000";"${ts('2026-03-01T20:01:00Z')}";"F2 D";"1";"oups"`,
    `"333";"OH";"21000";"${ts('2026-03-02T20:00:00Z')}";"L";"2";""`,
    `"pyra";"Normal";"3100";"${ts('2026-03-03T20:00:00Z')}";"U";"0";""`,
  ].join('\n');
  const data = parseTimerExport(csv);

  it('regroupe par puzzle et catégorie', () => {
    expect(data.source).toBe('twistytimer');
    expect(data.sessions.map((s) => [s.name, s.scrambleType, s.solves.length])).toEqual([
      ['3x3', '333', 2],
      ['3x3 OH', '333', 1],
      ['Pyraminx', 'pyram', 1],
    ]);
  });

  it('lit les pénalités (le temps stocké inclut le +2)', () => {
    const [ok, plus2] = data.sessions[0]!.solves;
    expect(effectiveMs(ok!)).toBe(12340);
    expect(plus2!.penalty).toBe('plus2');
    expect(effectiveMs(plus2!)).toBe(15000);
    expect(plus2!.comment).toBe('oups');
    expect(data.sessions[1]!.solves[0]!.penalty).toBe('dnf');
  });

  it('se classe comme les sessions csTimer', () => {
    expect(guessSession(data.sessions[1]!)).toMatchObject({ kind: 'event', event: '333oh' });
    expect(guessSession(data.sessions[2]!)).toMatchObject({ kind: 'event', event: 'pyram' });
  });
});

describe('CubeDesk', () => {
  const json = JSON.stringify({
    sessions: [{ id: 'a', name: 'Main 3x3' }],
    solves: [
      { raw_time: 11.52, time: 11.52, cube_type: '333', session_id: 'a', scramble: 'R U', ended_at: ts('2026-05-01T18:00:00Z'), dnf: false, plus_two: false },
      { raw_time: 12.1, time: 14.1, cube_type: '333', session_id: 'a', ended_at: ts('2026-05-01T18:01:00Z'), dnf: false, plus_two: true },
      { raw_time: 2.3, cube_type: '333', trainer_name: 'PLL', ended_at: '2026-05-02T10:00:00Z', dnf: false, plus_two: false },
    ],
  });
  const data = parseTimerExport(json);

  it('lit sessions, temps en secondes et pénalités', () => {
    expect(data.source).toBe('cubedesk');
    const main = data.sessions.find((s) => s.name === 'Main 3x3')!;
    expect(main.solves.map(effectiveMs)).toEqual([11520, 14100]);
    expect(main.solves[0]!.scramble).toBe('R U');
  });

  it('range les solves du trainer en drill', () => {
    const trainer = data.sessions.find((s) => s.name === 'Trainer PLL')!;
    expect(trainer.solves[0]!.timestamp).toBe(ts('2026-05-02T10:00:00Z'));
    expect(guessSession(trainer)).toMatchObject({ kind: 'drill', needsReview: false });
  });
});

describe('CSV générique (CubeTime et autres)', () => {
  it('reconnaît les colonnes par leur nom', () => {
    const csv = [
      'Session,Time,Date,Scramble,Penalty,Comment',
      '3x3,12.34,2026-06-01T20:00:00Z,R U,,',
      '3x3,1:02.50,2026-06-01T20:01:00Z,F,+2,',
      '2x2x2,DNF(4.20),2026-06-02T20:00:00Z,U,DNF,',
    ].join('\n');
    const data = parseTimerExport(csv);
    expect(data.source).toBe('csv');
    expect(data.sessions.map((s) => [s.name, s.scrambleType])).toEqual([['3x3', '333'], ['2x2x2', '222']]);
    expect(data.sessions[0]!.solves.map(effectiveMs)).toEqual([12340, 64500]);
    expect(data.sessions[1]!.solves[0]!.penalty).toBe('dnf');
    expect(data.sessions[1]!.solves[0]!.rawMs).toBe(4200);
  });

  it('gère le point-virgule, les millisecondes et les horodatages', () => {
    const csv = ['time (ms);timestamp', `12340;${Math.round(ts('2026-07-01T10:00:00Z') / 1000)}`].join('\n');
    const s = parseTimerExport(csv).sessions[0]!;
    expect(s.solves[0]).toMatchObject({ rawMs: 12340, timestamp: ts('2026-07-01T10:00:00Z') });
  });
});

describe('utilitaires', () => {
  it('lit les durées et les dates', () => {
    expect(parseDuration('12.34')).toBe(12340);
    expect(parseDuration('12,34')).toBe(12340);
    expect(parseDuration('12340')).toBe(12340);
    expect(parseDuration('1:05.21')).toBe(65210);
    expect(parseDuration('7', 's')).toBe(7000);
    expect(parseDuration('')).toBeNull();
    expect(parseTimestamp(1782000000)).toBe(1782000000000);
    expect(parseTimestamp('1782000000000')).toBe(1782000000000);
    expect(parseTimestamp('pas une date')).toBeNull();
  });
});
