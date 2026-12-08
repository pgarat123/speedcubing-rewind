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
  /** Un palier qui se fête (100e compétition…). */
  party: [30, 40, 30, 40, 90],
  /** Six seven : l'écran tremble. */
  shake: [50, 30, 50, 30, 50],
  /** Le chrono s'arrête. */
  stop: 40,
} satisfies Record<string, number | number[]>;

export function buzz(pattern: number | number[]): void {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Navigateur sans vibration ou bloquée : rien à faire.
  }
}
