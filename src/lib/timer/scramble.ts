import type { EventId } from '../events';

/**
 * Devine le puzzle d'un solve à partir de la notation de son scramble.
 * Utile pour les exports qui n'indiquent pas l'épreuve (CubeTime, CSV).
 *
 *  - Megaminx : R++ D--          - Square-1 : (1,0) / (-3,0) /
 *  - Clock : UR2+ DL1- ALL3+ y2  - 6x6 / 7x7 : mouvements 3Rw (7x7 si ~100 coups)
 *  - 3BLD : scramble 3x3 suivi de 1 à 3 mouvements larges (Rw Uw')
 *  - 4x4 / 5x5 : mouvements larges partout (5x5 si ~60 coups)
 *  - Pyraminx : pointes en minuscules (r l u b)
 *  - Skewb : R L U B seulement, court
 *  - 2x2 : R U F seulement, ou moins de 14 coups
 *  - 3x3 : 15 à 25 coups sur les six faces
 */
export function detectPuzzle(scramble: string | undefined): EventId | null {
  if (!scramble) return null;
  const s = scramble.trim();
  if (!s) return null;
  if (/[RD](\+\+|--)/.test(s)) return 'minx';
  if (/\(\s*-?\d+\s*,\s*-?\d+\s*\)/.test(s)) return 'sq1';
  if (/\b(UR|DR|DL|UL|ALL)\d[+-]/.test(s)) return 'clock';

  const tokens = s.split(/\s+/).filter(Boolean);
  if (tokens.some((t) => !/^\d?[RLUDFBrlubxyz]w?['2]?$/.test(t))) return null;
  const n = tokens.length;

  if (tokens.some((t) => /^3[RLUDFB]w/.test(t))) return n >= 90 ? '777' : '666';

  const wide = tokens.map((t) => /^[RLUDFB]w/.test(t));
  const wideCount = wide.filter(Boolean).length;
  if (wideCount > 0) {
    const firstWide = wide.indexOf(true);
    const trailingOnly = wide.slice(firstWide).every(Boolean) && wideCount <= 3;
    if (trailingOnly && n - wideCount >= 15 && n <= 25) return '333bf';
    return n >= 50 ? '555' : '444';
  }

  const faces = new Set(tokens.map((t) => t[0]!));
  if (tokens.some((t) => /^[rlub]'?$/.test(t))) return 'pyram';
  if ([...faces].every((f) => 'RLUB'.includes(f)) && n <= 12) return 'skewb';
  if ([...faces].every((f) => 'RUF'.includes(f)) && n <= 13) return '222';
  if (n < 14) return '222';
  if (n <= 25) return '333';
  return null;
}

/**
 * Puzzle d'une session : vote sur ses scrambles (jusqu'à 40). Il faut au
 * moins 70 % d'accord parmi les scrambles reconnus, sinon null.
 */
export function inferSessionPuzzle(scrambles: readonly (string | undefined)[]): EventId | null {
  const votes = new Map<EventId, number>();
  let known = 0;
  for (const s of scrambles.slice(0, 40)) {
    const p = detectPuzzle(s);
    if (!p) continue;
    known++;
    votes.set(p, (votes.get(p) ?? 0) + 1);
  }
  const best = [...votes.entries()].sort((a, b) => b[1] - a[1])[0];
  return best && best[1] >= known * 0.7 ? best[0] : null;
}
