/**
 * Vibrations de la story : l'API Vibration sur Android, un retour haptique
 * plus léger sur iPhone (voir iosTick). Coupées en mode léger.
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

/**
 * iPhone (iOS 18 et plus) : Safari n'a pas l'API Vibration, mais basculer un
 * interrupteur natif (<input type="checkbox" switch>) donne un petit retour
 * haptique. Un interrupteur caché, basculé à chaque « tic ».
 */
let iosSwitch: HTMLLabelElement | null = null;
function iosTick(): void {
  if (!iosSwitch) {
    const label = document.createElement('label');
    label.setAttribute('aria-hidden', 'true');
    label.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.tabIndex = -1;
    label.appendChild(input);
    document.body.appendChild(label);
    iosSwitch = label;
  }
  iosSwitch.click();
}

export function buzz(pattern: number | number[]): void {
  try {
    // Avant le premier toucher, le navigateur refuse toute vibration et le signale
    // en erreur dans la console (story ouverte par un lien partagé) : on s'abstient.
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    if (typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
      return;
    }
    // Sans vibreur (iPhone) : un tic par impulsion du motif, aux mêmes moments.
    const steps = typeof pattern === 'number' ? [pattern] : pattern;
    let at = 0;
    steps.forEach((ms, i) => {
      if (i % 2 === 0) {
        if (at === 0) iosTick();
        else window.setTimeout(iosTick, at);
      }
      at += Math.max(ms, i % 2 === 0 ? 0 : 90);
    });
  } catch {
    // Navigateur sans vibration ni retour haptique : rien à faire.
  }
}
