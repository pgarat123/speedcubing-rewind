/**
 * Vibrations de la story (Android : l'API Vibration n'existe pas sur iPhone,
 * l'appel y est simplement ignoré). Coupées en mode léger.
 */
export const HAPTICS = {
  /** Glissé vers la case voisine. */
  card: 8,
  /** Le cube commence son quart de tour. */
  turn: [10, 70, 16],
  /** On replonge dans une case. */
  land: 12,
  /** La face se pose sur la grille du récap. */
  recap: [16, 50, 16, 50, 36],
} satisfies Record<string, number | number[]>;

export function buzz(pattern: number | number[]): void {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Navigateur sans vibration ou bloquée : rien à faire.
  }
}
