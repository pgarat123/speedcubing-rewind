import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { guessSession } from '../src/lib/timer/classify';
import { TimerParseError } from '../src/lib/timer/cstimer';
import { parseTimerExport, parseTimerExports } from '../src/lib/timer/import';
import { parseDuration, parseTimestamp, sessionFromFileName } from '../src/lib/timer/others';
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

describe('CubeTime', () => {
  // Format réel : Time,Comment,Scramble,Date ; dates "2025-07-05 21:33:49 +0000" ; un fichier par session.
  const csv = [
    'Time,Comment,Scramble,Date',
    '14.402554988861084,"",B U L B D2,2026-07-05 21:33:49 +0000',
    '12.438215017318726,"",R\' F2 L2,2026-07-02 12:44:30 +0000',
    '58.1,"","R-- D++ U\nR++ D-- U\'",2026-07-03 10:00:00 +0000',
  ].join('\n');

  it('lit les dates CubeTime et nomme la session d\'après le fichier', () => {
    const data = parseTimerExport(csv, 'CubeTime - 1 juillet.csv');
    expect(data.source).toBe('cubetime');
    expect(data.sessions.map((s) => s.name)).toEqual(['1 juillet']);
    const solves = data.sessions[0]!.solves;
    expect(solves).toHaveLength(3);
    expect(solves[0]!.timestamp).toBe(Date.parse('2026-07-02T12:44:30Z'));
    expect(solves[0]!.rawMs).toBe(12438);
    // Les lignes de scramble sont recollées avec une espace.
    expect(solves[1]!.scramble).toBe("R-- D++ U R++ D-- U'");
  });

  it('recolle les scrambles Megaminx écrits sur plusieurs lignes sans guillemets', () => {
    const mega = ['Time,Comment,Scramble,Date', '221.17,"",R-- D-- U\'', 'R++ D++ U', 'R-- D++ U,2026-11-16 07:32:55 +0000', '179.4,"",R++ D-- U,2026-11-16 07:40:00 +0000'].join('\n');
    const s = parseTimerExport(mega, 'CubeTime - Mega lol.csv').sessions[0]!;
    expect(s.scrambleType).toBe('minx');
    expect(s.solves.map((x) => x.rawMs)).toEqual([221170, 179400]);
    expect(s.solves[0]!.scramble).toBe("R-- D-- U' R++ D++ U R-- D++ U");
  });

  it('fusionne plusieurs fichiers et signale ceux qui sont illisibles', () => {
    const merged = parseTimerExports([
      { name: 'CubeTime - Daily.csv', text: csv },
      // Une autre session : d'autres solves (les mêmes seraient comptés une seule fois).
      { name: 'CubeTime - Mega lol.csv', text: csv.replaceAll('2026-07', '2026-08') },
      { name: 'notes.txt', text: 'rien à voir' },
    ]);
    expect(merged.data.sessions.map((s) => [s.id, s.name])).toEqual([
      ['CubeTime - Daily.csv#1', 'Daily'],
      ['CubeTime - Mega lol.csv#1', 'Mega lol'],
    ]);
    expect(merged.data.sessions[1]!.scrambleType).toBe('minx');
    expect(merged.ok).toHaveLength(2);
    expect(merged.failed).toEqual([{ name: 'notes.txt', code: 'unknown_format' }]);
    expect(() => parseTimerExports([{ name: 'a.txt', text: 'x' }])).toThrow(TimerParseError);
  });
});

describe('le même timer exporté plusieurs fois', () => {
  // Export csTimer minimal : une session par nom, des solves [ms, date ISO].
  const cs = (sessions: [string, [number, string][]][]) =>
    JSON.stringify({
      ...Object.fromEntries(sessions.map(([, solves], i) => [`session${i + 1}`, solves.map(([ms, iso]) => [[0, ms], "R U R'", '', Date.parse(iso) / 1000])])),
      properties: { sessionData: JSON.stringify(Object.fromEntries(sessions.map(([name], i) => [String(i + 1), { name, opt: {} }]))) },
    });
  const early: [number, string][] = [[12000, '2026-03-01T20:00:00Z'], [13000, '2026-03-01T20:01:00Z'], [11000, '2025-12-01T20:00:00Z']];
  const later: [number, string][] = [...early, [10500, '2026-12-15T20:00:00Z']];

  it('ne compte pas deux fois un export déposé sous deux noms', () => {
    const a = cs([['Main', early], ['Vide', []]]);
    const { data, duplicates } = parseTimerExports([{ name: 'cstimer_20261207.txt', text: a }, { name: 'cstimer_20261208.txt', text: a }]);
    expect(data.sessions.map((s) => [s.name, s.solves.length])).toEqual([['Main', 3], ['Vide', 0]]);
    expect(duplicates).toEqual({ 2026: 2, 2025: 1 });
  });

  it('ajoute à la session existante les solves d\'un export plus récent', () => {
    const { data, duplicates } = parseTimerExports([
      { name: 'cstimer_20261207.txt', text: cs([['Main', early]]) },
      { name: 'cstimer_20261220.txt', text: cs([['Main', later], ['OLL', [[2000, '2026-12-16T20:00:00Z']]]]) },
    ]);
    expect(data.sessions.map((s) => [s.id, s.solves.length])).toEqual([['cstimer_20261207.txt#1', 4], ['cstimer_20261220.txt#2', 1]]);
    expect(data.sessions[0]!.solves.map((s) => s.rawMs)).toEqual([11000, 12000, 13000, 10500]);
    expect(duplicates[2026]).toBe(2);
  });

  it('garde les doublons à l\'intérieur d\'un même fichier', () => {
    const twice = cs([['A', early], ['B', early]]);
    const { data, duplicates } = parseTimerExports([{ name: 'x.txt', text: twice }]);
    expect(data.sessions.map((s) => s.solves.length)).toEqual([3, 3]);
    expect(duplicates).toEqual({});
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
    expect(parseTimestamp('2025-07-05 21:33:49 +0000')).toBe(Date.parse('2025-07-05T21:33:49Z'));
    expect(parseTimestamp('2025-07-05 23:33:49 +0200')).toBe(Date.parse('2025-07-05T21:33:49Z'));
    expect(sessionFromFileName('CubeTime - Reprise septembre.csv')).toBe('Reprise septembre');
  });
});
