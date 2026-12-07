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
  const times: number[] = [];
  let solves = 0;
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
    if (t !== null) times.push(t);
  }
  return {
    solves,
    meanMs: times.length ? times.reduce((a, b) => a + b, 0) / times.length : null,
    bestMs: times.length ? Math.min(...times) : null,
    removed,
    otherYears,
  };
}
