import { TimerParseError } from './cstimer';
import { inferSessionPuzzle } from './scramble';
import type { Penalty, Solve, TimerExport, TimerSession, TimerSource } from './types';

/**
 * Parsers des autres timers. Écrits d'après les formats d'export connus,
 * sans export réel sous la main : volontairement tolérants, à valider
 * avec de vrais fichiers.
 */

/** Regroupe des solves par session et produit le format commun. */
function buildExport(source: TimerSource, rows: { session: string; scrambleType: string; solve: Solve }[]): TimerExport {
  const map = new Map<string, TimerSession>();
  for (const { session, scrambleType, solve } of rows) {
    let s = map.get(session);
    if (!s) {
      s = { id: String(map.size + 1), name: session, scrambleType, rank: map.size + 1, solves: [] };
      map.set(session, s);
    }
    s.solves.push(solve);
  }
  const sessions = [...map.values()];
  for (const s of sessions) s.solves.sort((a, b) => a.timestamp - b.timestamp);
  if (sessions.every((s) => s.solves.length === 0)) throw new TimerParseError('empty', "L'export ne contient aucun solve.");
  return { source, sessions };
}

/** Horodatage en ms : secondes ou millisecondes epoch, ou date lisible. */
export function parseTimestamp(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v < 1e11 ? v * 1000 : v;
  if (typeof v !== 'string' || !v.trim()) return null;
  const t = v.trim();
  if (/^\d+(\.\d+)?$/.test(t)) return parseTimestamp(Number(t));
  // "2025-07-05 21:33:49 +0000" (CubeTime) : pas de l'ISO, on le remet en forme.
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)\s*(?:([+-]\d{2}):?(\d{2})|(Z|UTC|GMT))?$/i.exec(t);
  const iso = m ? `${m[1]}T${m[2]}${m[3] ? `${m[3]}:${m[4]}` : m[5] ? 'Z' : ''}` : t;
  const d = Date.parse(iso);
  return Number.isNaN(d) ? null : d;
}

/** "12.34", "1:05.21", "12340" (ms) → ms. `unit` force l'unité des nombres simples. */
export function parseDuration(v: string, unit: 'ms' | 's' | 'auto' = 'auto'): number | null {
  const t = v.trim().replace(',', '.').replace(/[+]$/, '');
  if (!t) return null;
  const parts = t.split(':');
  if (parts.length > 1) {
    const secs = parts.reduce((acc, p) => acc * 60 + Number(p), 0);
    return Number.isFinite(secs) ? Math.round(secs * 1000) : null;
  }
  const n = Number(t);
  if (!Number.isFinite(n) || n <= 0) return null;
  if (unit === 'ms') return Math.round(n);
  if (unit === 's') return Math.round(n * 1000);
  // Sans indication : un nombre à décimales ou < 1000 est en secondes.
  return t.includes('.') || n < 1000 ? Math.round(n * 1000) : Math.round(n);
}

// ---------- Twisty Timer (Android) ----------

const TWISTY_PUZZLES: Record<string, string> = {
  '222': '222', '333': '333', '444': '444', '555': '555', '666': '666', '777': '777',
  clock: 'clock', mega: 'minx', pyra: 'pyram', skewb: 'skewb', sq1: 'sq1',
};
const TWISTY_NAMES: Record<string, string> = { mega: 'Megaminx', pyra: 'Pyraminx', skewb: 'Skewb', sq1: 'Square-1', clock: 'Clock' };

export function isTwistyTimer(rows: string[][]): boolean {
  const h = rows[0]?.map((c) => c.toLowerCase()) ?? [];
  return h.includes('puzzle') && h.includes('category') && h.some((c) => c.startsWith('time'));
}

/**
 * Sauvegarde Twisty Timer : Puzzle;Category;Time(millis);Date(millis);Scramble;Penalty;Comment.
 * Pénalité 0 = aucune, 1 = +2, 2 = DNF. Le temps stocké inclut déjà le +2.
 */
export function parseTwistyTimer(rows: string[][]): TimerExport {
  const h = rows[0]!.map((c) => c.toLowerCase());
  const col = (prefix: string) => h.findIndex((c) => c.startsWith(prefix));
  const [iP, iC, iT, iD, iS, iPen, iCom] = [col('puzzle'), col('category'), col('time'), col('date'), col('scramble'), col('penalty'), col('comment')];
  const out = [];
  for (const r of rows.slice(1)) {
    const puzzle = (r[iP] ?? '').toLowerCase();
    const time = Number(r[iT]);
    const ts = parseTimestamp(r[iD]);
    if (!Number.isFinite(time) || time <= 0 || ts === null) continue;
    const pen = r[iPen] === '2' ? 'dnf' : r[iPen] === '1' ? 'plus2' : 'none';
    const solve: Solve = { rawMs: pen === 'plus2' ? Math.max(1, time - 2000) : time, penalty: pen, timestamp: ts };
    if (iS >= 0 && r[iS]) solve.scramble = r[iS];
    if (iCom >= 0 && r[iCom]) solve.comment = r[iCom];
    const event = TWISTY_PUZZLES[puzzle] ?? puzzle;
    const category = r[iC] || 'Normal';
    const puzzleName = TWISTY_NAMES[puzzle] ?? (/^\d{3}$/.test(puzzle) ? `${puzzle[0]}x${puzzle[0]}` : puzzle);
    out.push({ session: category.toLowerCase() === 'normal' ? puzzleName : `${puzzleName} ${category}`, scrambleType: event, solve });
  }
  return buildExport('twistytimer', out);
}

// ---------- CubeDesk (web) ----------

interface CubeDeskSolve {
  time?: unknown;
  raw_time?: unknown;
  cube_type?: unknown;
  session_id?: unknown;
  scramble?: unknown;
  started_at?: unknown;
  ended_at?: unknown;
  created_at?: unknown;
  dnf?: unknown;
  plus_two?: unknown;
  notes?: unknown;
  trainer_name?: unknown;
}

export function isCubeDesk(data: unknown): data is { solves: CubeDeskSolve[]; sessions?: { id?: unknown; name?: unknown }[] } {
  if (typeof data !== 'object' || data === null || !Array.isArray((data as { solves?: unknown }).solves)) return false;
  const first = (data as { solves: unknown[] }).solves[0];
  return typeof first === 'object' && first !== null && ('cube_type' in first || 'raw_time' in first);
}

/** Export JSON de CubeDesk : { solves: [...], sessions: [...] }, temps en secondes. */
export function parseCubeDesk(data: { solves: CubeDeskSolve[]; sessions?: { id?: unknown; name?: unknown }[] }): TimerExport {
  const names = new Map((data.sessions ?? []).map((s) => [String(s.id), typeof s.name === 'string' ? s.name : '']));
  const out = [];
  for (const s of data.solves) {
    const raw = typeof s.raw_time === 'number' ? s.raw_time : typeof s.time === 'number' ? s.time : null;
    const ts = parseTimestamp(s.ended_at ?? s.started_at ?? s.created_at);
    if (raw === null || raw <= 0 || ts === null) continue;
    const ms = raw < 10_000 ? Math.round(raw * 1000) : Math.round(raw);
    const penalty: Penalty = s.dnf === true ? 'dnf' : s.plus_two === true ? 'plus2' : 'none';
    const solve: Solve = { rawMs: ms, penalty, timestamp: ts };
    if (typeof s.scramble === 'string' && s.scramble) solve.scramble = s.scramble;
    if (typeof s.notes === 'string' && s.notes) solve.comment = s.notes;
    const cube = typeof s.cube_type === 'string' ? s.cube_type : '333';
    const trainer = typeof s.trainer_name === 'string' && s.trainer_name ? s.trainer_name : null;
    const sessionName = trainer ? `Trainer ${trainer}` : names.get(String(s.session_id)) || cube;
    out.push({ session: sessionName, scrambleType: trainer ? 'drill' : cube, solve });
  }
  return buildExport('cubedesk', out);
}

// ---------- CSV générique (CubeTime et autres) ----------

const COLS = {
  time: /^(time|temps|result|résultat|solve ?time|value)\b/i,
  date: /(date|timestamp|created|ended|when)/i,
  scramble: /(scramble|mélange)/i,
  penalty: /(penalt|pénalit|dnf|\+2)/i,
  session: /(session|puzzle|event|épreuve|category|catégorie|cube|type)/i,
  comment: /(comment|note)/i,
};

/**
 * CSV avec une ligne d'en-tête : colonnes reconnues par leur nom.
 * Il faut au moins un temps et une date par solve.
 */
/**
 * CSV avec une ligne d'en-tête. Sans colonne de session, la session prend le
 * nom du fichier (CubeTime exporte un fichier par session : "CubeTime - Daily.csv").
 */
export function parseGenericCsv(rows: string[][], fileName?: string): TimerExport {
  const h = rows[0] ?? [];
  const find = (re: RegExp, except: number[] = []) => h.findIndex((c, i) => !except.includes(i) && re.test(c));
  const iT = find(COLS.time);
  const iD = find(COLS.date, [iT]);
  if (iT < 0) throw new TimerParseError('unknown_format', 'Format de fichier non reconnu.');
  if (iD < 0) throw new TimerParseError('no_dates', 'Les solves de ce fichier ne sont pas datés.');
  const iS = find(COLS.scramble);
  const iPen = find(COLS.penalty, [iT, iD]);
  const iSes = find(COLS.session, [iT, iD, iS]);
  const iCom = find(COLS.comment);
  const unit = /ms|milli/i.test(h[iT]!) ? 'ms' : /\(s\)|sec/i.test(h[iT]!) ? 's' : 'auto';

  const out = [];
  for (const r of rows.slice(1)) {
    const cell = r[iT] ?? '';
    const ts = parseTimestamp(r[iD]);
    if (ts === null) continue;
    const penCell = (iPen >= 0 ? r[iPen] ?? '' : '').toLowerCase();
    let penalty: Penalty = 'none';
    if (/dnf/i.test(cell) || penCell === 'dnf' || penCell === '2' || penCell === 'true' && /dnf/i.test(h[iPen] ?? '')) penalty = 'dnf';
    else if (/\+$/.test(cell.trim()) || penCell === '+2' || penCell === '1' || penCell === '2000' || penCell === 'true' && /\+2|plus/i.test(h[iPen] ?? '')) penalty = 'plus2';
    const parsed = parseDuration(cell.replace(/dnf\(?|\)/gi, ''), unit);
    if (parsed === null) continue;
    const solve: Solve = { rawMs: parsed, penalty, timestamp: ts };
    if (iS >= 0 && r[iS]) solve.scramble = r[iS];
    if (iCom >= 0 && r[iCom]) solve.comment = r[iCom];
    const session = (iSes >= 0 && r[iSes]) || sessionFromFileName(fileName) || 'Sessions';
    out.push({ session, scrambleType: normalizeEvent(session) ?? '', solve });
  }
  if (!out.length) throw new TimerParseError('empty', "L'export ne contient aucun solve lisible.");
  const cubeTime = h.join(',').toLowerCase() === 'time,comment,scramble,date';
  const data = buildExport(cubeTime ? 'cubetime' : 'csv', out);
  // Le nom de session ne dit pas le puzzle : on le devine d'après les scrambles, 3x3 par défaut.
  for (const s of data.sessions) {
    if (!s.scrambleType) s.scrambleType = inferSessionPuzzle(s.solves.map((x) => x.scramble)) ?? '333';
  }
  return data;
}

/** "CubeTime - Daily.csv" → "Daily". */
export function sessionFromFileName(fileName?: string): string | null {
  if (!fileName) return null;
  const base = fileName.replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, '').replace(/^cubetime\s*-\s*/i, '').trim();
  return base || null;
}

/** "3x3", "2x2x2", "Pyraminx" → id d'épreuve WCA si le nom le dit, sinon null. */
export function normalizeEvent(name: string): string | null {
  const n = name.toLowerCase();
  const cube = /(\d)\s*x\s*\1/.exec(n);
  if (cube) return `${cube[1]}${cube[1]}${cube[1]}`;
  if (/pyra/.test(n)) return 'pyram';
  if (/skewb/.test(n)) return 'skewb';
  if (/mega|minx/.test(n)) return 'minx';
  if (/sq(uare)?[- ]?1/.test(n)) return 'sq1';
  if (/clock/.test(n)) return 'clock';
  if (/^(222|333|444|555|666|777)/.test(n)) return n.slice(0, 3);
  return null;
}
