import { effectiveMs, type Solve, type TimerExport, type TimerSession } from './types';

/**
 * Solves retirés à la main depuis l'écran Sessions (mauvais chrono, solve de
 * test...). Clé stable d'un solve : horodatage + temps brut.
 */
export type Exclusions = Record<string, string[]>;

export const solveKey = (s: Solve): string => `${s.timestamp}:${s.rawMs}`;

/** L'export sans les solves retirés. */
export function applyExclusions(data: TimerExport, excluded: Exclusions): TimerExport {
  if (!Object.values(excluded).some((k) => k.length)) return data;
  return {
    ...data,
    sessions: data.sessions.map((s) => {
      const keys = excluded[s.id];
      if (!keys?.length) return s;
      const set = new Set(keys);
      return { ...s, solves: s.solves.filter((x) => !set.has(solveKey(x))) };
    }),
  };
}

export interface LiveSummary {
  solves: number;
  meanMs: number | null;
  bestMs: number | null;
  removed: number;
  /** Solves de la session datés d'une autre année (ne comptent pas). */
  otherYears: number;
}

/** Nombre, moyenne et meilleur single de l'année, retraits compris. */
export function liveSummary(session: TimerSession, year: number, excluded: readonly string[] = []): LiveSummary {
  const set = new Set(excluded);
  let removed = 0;
  let otherYears = 0;
  let solves = 0;
  let timed = 0;
  let sum = 0;
  let best: number | null = null;
  for (const s of session.solves) {
    if (new Date(s.timestamp).getFullYear() !== year) {
      otherYears++;
      continue;
    }
    if (set.has(solveKey(s))) {
      removed++;
      continue;
    }
    solves++;
    const t = effectiveMs(s);
    if (t === null) continue;
    timed++;
    sum += t;
    // Pas de Math.min(...temps) : au-delà de quelques dizaines de milliers de valeurs
    // (environ 65 000 sur Safari), l'appel dépasse la pile et l'import échoue.
    if (best === null || t < best) best = t;
  }
  return { solves, meanMs: timed ? sum / timed : null, bestMs: best, removed, otherYears };
}
