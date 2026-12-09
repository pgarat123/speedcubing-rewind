/**
 * Affichage des temps et des nombres.
 * Les temps de solve suivent la notation speedcubing (12.76, 1:07.84) quelle
 * que soit la langue ; les autres décimales suivent la locale (29,3 h en FR).
 */

/** Temps en centièmes (WCA) vers "12.76" ou "1:07.84". DNF/DNS pour -1/-2. */
export function formatCs(cs: number): string {
  if (cs === -1) return 'DNF';
  if (cs === -2) return 'DNS';
  if (cs <= 0) return '';
  const total = Math.round(cs);
  const minutes = Math.floor(total / 6000);
  const rest = total - minutes * 6000;
  const sec = Math.floor(rest / 100);
  const hund = String(rest % 100).padStart(2, '0');
  return minutes > 0 ? `${minutes}:${String(sec).padStart(2, '0')}.${hund}` : `${sec}.${hund}`;
}

/** Temps en ms vers la notation speedcubing, tronqué au centième comme les timers. */
export function formatMs(ms: number | null): string {
  if (ms === null) return 'DNF';
  // Sous le centième (solve de 1 ms, saisie ratée) : 0.00 plutôt qu'un texte vide.
  const cs = Math.floor(ms / 10 + 1e-6);
  return cs > 0 ? formatCs(cs) : '0.00';
}

/** Résultat WCA selon l'épreuve (FMC en coups, MBLD décodé). */
export function formatWcaResult(event: string, value: number, kind: 'single' | 'average'): string {
  if (value <= 0) return formatCs(value);
  if (event === '333fm') return kind === 'single' ? String(value) : (value / 100).toFixed(2);
  if (event === '333mbf') return formatMbld(value);
  return formatCs(value);
}

/** Décode le format MBLD 0DDTTTTTMM : "solved/attempted mm:ss". */
export function formatMbld(value: number): string {
  const { solved, attempted, seconds } = decodeMbld(value);
  return `${solved}/${attempted} ${clockTime(seconds)}`;
}

/** Décode un résultat MBLD 0DDTTTTTMM : points = réussis - ratés. */
export function decodeMbld(value: number): { solved: number; attempted: number; points: number; seconds: number } {
  const missed = value % 100;
  const seconds = Math.floor(value / 100) % 100_000;
  const points = 99 - Math.floor(value / 10_000_000);
  const solved = points + missed;
  return { solved, attempted: solved + missed, points, seconds };
}

/**
 * Écart entre deux résultats MBLD (le premier est l'ancien) : en points gagnés
 * ("+2 pts"), ou en temps gagné à points égaux ("−3:12").
 */
export function mbldDelta(previous: number, value: number): string {
  const a = decodeMbld(previous);
  const b = decodeMbld(value);
  const dp = b.points - a.points;
  if (dp > 0) return `+${dp} pt${dp > 1 ? 's' : ''}`;
  return `−${clockTime(Math.max(0, a.seconds - b.seconds))}`;
}

function clockTime(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** Durée en heures pour les cartes : "29 h" au-delà de 10 h, "8 h 52 min" en dessous. */
export function formatDuration(ms: number): { hours: number; minutes: number } {
  const totalMin = Math.round(ms / 60_000);
  return { hours: Math.floor(totalMin / 60), minutes: totalMin % 60 };
}

/** Nombre avec séparateur de milliers de la locale ("3 759" en FR, "3,759" en EN). */
export function formatInt(n: number, locale: string): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(n);
}

/** Pourcentage entier ("58 %" en FR, "58%" en EN). */
export function formatPercent(share: number, locale: string): string {
  return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(share);
}
