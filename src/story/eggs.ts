/**
 * Easter eggs : des temps qui font sourire (6.7, 4.04, 12.34, 9.99…) et des
 * paliers qui se fêtent (100e compétition, 10 000e solve, 10 ans).
 */

export type FunnyKind = 'sixSeven' | 'notFound' | 'sequence' | 'justSub' | 'round';

export interface Funny {
  kind: FunnyKind;
  /** justSub : le palier frôlé (10 pour 9.99). sequence : les chiffres (« 1, 2, 3, 4 »). */
  sub?: number;
  digits?: string;
  /** justSub : centièmes d'avance. */
  margin?: number;
}

/** Chiffres d'un temps en centièmes, tels qu'affichés (1:23.45 → "12345"). */
function shownDigits(cs: number): string {
  const total = Math.floor(cs / 100);
  const c = String(cs % 100).padStart(2, '0');
  const m = Math.floor(total / 60);
  return m ? `${m}${String(total % 60).padStart(2, '0')}${c}` : `${total}${c}`;
}

/**
 * À partir de 10 minutes, la WCA arrondit les résultats à la seconde
 * (règlement 9f2) : ils tombent toujours « pile », ce n'est pas une blague.
 */
const ROUNDED_FROM_CS = 60_000;

/** Un temps (en centièmes) qui mérite une blague, du plus rare au plus courant. */
export function funnyTime(cs: number): Funny | null {
  if (!Number.isInteger(cs) || cs <= 0) return null;
  const s = Math.floor(cs / 100);
  const c = cs % 100;
  if (cs === 404) return { kind: 'notFound' };
  // 6.7… ou …67 : « six seven ».
  if ((s === 6 && Math.floor(c / 10) === 7) || c === 67) return { kind: 'sixSeven' };
  // Chiffres qui se suivent : 2.34, 12.34, 1:23.45.
  const d = shownDigits(cs);
  if (d.length >= 3 && [...d].every((x, i) => i === 0 || Number(x) === Number(d[i - 1]) + 1)) return { kind: 'sequence', digits: [...d].join(', ') };
  // Sub de justesse : 9.98, 9.99, 59.99.
  if (c >= 98) return { kind: 'justSub', sub: s + 1, margin: 100 - c };
  // Le compte est rond : 10.00 (sous 10 minutes, au-delà c'est l'arrondi WCA).
  if (c === 0 && s >= 2 && cs < ROUNDED_FROM_CS) return { kind: 'round' };
  return null;
}

/** Palier en secondes tel qu'on le dit : « 10 », et « 1:31 » au-delà d'une minute. */
export function subLabel(seconds: number): string {
  return seconds >= 60 ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : String(seconds);
}

/** Épreuves chronométrées (le FMC compte des coups, le multi-blind est encodé). */
export const isTimed = (event: string) => event !== '333fm' && event !== '333mbf';

/** Le premier temps rigolo d'une liste, dans l'ordre donné. */
export function firstFunny<T extends { event: string; value: number }>(items: readonly T[]): (T & { funny: Funny }) | null {
  for (const it of items) {
    if (!isTimed(it.event)) continue;
    const funny = funnyTime(it.value);
    if (funny) return { ...it, funny };
  }
  return null;
}

const COMP_MILESTONES = [25, 50, 100, 150, 200, 250, 300, 400, 500];

/** Palier de compétitions franchi dans l'année (le plus haut), et sa place dans l'année. */
export function competitionMilestone(career: number, thisYear: number): { count: number; index: number } | null {
  const before = career - thisYear;
  const m = COMP_MILESTONES.filter((x) => x > before && x <= career).pop();
  return m ? { count: m, index: m - before - 1 } : null;
}

/** Années de compétitions qui se fêtent : 5, 10, 15… */
export const isRoundSeniority = (seasons: number) => seasons >= 5 && seasons % 5 === 0;
