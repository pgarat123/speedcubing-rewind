import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { ofCountryFr } from '../lib/countryFr';
import type { EventStyle, Style } from '../lib/wca/style';

/**
 * Classement affiché pour les épreuves : la part de ceux qui ont tenté
 * l'épreuve (%), ou le rang national, continental, mondial. Choisi d'un tap
 * sur « Tes épreuves », repris par la tuile du récap, gardé d'une visite à
 * l'autre.
 */
export type RankMode = 'pct' | 'country' | 'continent' | 'world';
export const RANK_MODES: RankMode[] = ['pct', 'country', 'continent', 'world'];
const KEY = 'rewind:rankMode';
export const CONTINENT_KEYS: Record<string, string> = { _Europe: 'europe', _Asia: 'asia', _Africa: 'africa', '_North America': 'northAmerica', '_South America': 'southAmerica', _Oceania: 'oceania' };

/**
 * Palier « top N » d'un rang : le plus petit palier qui le contient (37e →
 * top 40, 967e → top 1 000). Plus fin au sommet, plus large ensuite.
 */
const BUCKETS = [1, 3, 5, 10, 20, 30, 40, 50, 75, 100, 150, 200, 300, 500, 750, 1000, 1500, 2000, 3000, 5000, 7500, 10000, 15000, 20000, 30000, 50000];
export function topBucket(rank: number): number {
  return BUCKETS.find((b) => b >= rank) ?? Math.ceil(rank / 50000) * 50000;
}

/** Rang d'une épreuve dans un mode, null en pourcentage ou s'il manque. */
export function rankOf(e: EventStyle, mode: RankMode): number | null {
  if (mode === 'pct' || !e.best?.ranks) return null;
  return e.best.ranks[mode] || null;
}

/**
 * Meilleure épreuve : la mieux classée en pourcentage, ou au rang choisi.
 * Au rang, seulement parmi les épreuves où l'on est dans la meilleure moitié
 * de ceux qui ont tenté (sinon un 1 400e sur 1 500 en 5BLD passerait devant).
 */
export function bestEventFor(st: Style, mode: RankMode): EventStyle | null {
  if (mode === 'pct') return st.bestEvent;
  const ok = st.events.filter((e) => rankOf(e, mode) !== null && e.best?.share != null && e.best.share <= 0.5);
  return ok.sort((a, b) => rankOf(a, mode)! - rankOf(b, mode)!)[0] ?? st.bestEvent;
}

// Petit magasin partagé : un changement sur une carte se voit sur les autres.
let current: RankMode = (() => {
  try {
    const v = localStorage.getItem(KEY) as RankMode | null;
    return v && RANK_MODES.includes(v) ? v : 'pct';
  } catch {
    return 'pct';
  }
})();
const listeners = new Set<() => void>();
function setMode(m: RankMode) {
  current = m;
  try {
    localStorage.setItem(KEY, m);
  } catch {
    // Stockage indisponible : le choix vaut pour cette visite.
  }
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Modes proposés : sans continent connu, le mode continental est sauté. */
export function modesFor(continent: string | null): RankMode[] {
  return continent && CONTINENT_KEYS[continent] ? RANK_MODES : RANK_MODES.filter((m) => m !== 'continent');
}

/** Le mode affiché (parmi ceux proposés) et le passage au suivant. */
export function useRankMode(available: readonly RankMode[]): [RankMode, () => void] {
  const mode = useSyncExternalStore(subscribe, () => current, () => current);
  const shown = available.includes(mode) ? mode : 'pct';
  const cycle = () => setMode(available[(Math.max(0, available.indexOf(shown)) + 1) % available.length]!);
  return [shown, cycle];
}

/** Noms et tournures d'un mode : « France », « de France », « d'Europe », « mondial ». */
export function useRankWords(country: string, continent: string | null) {
  const { t, i18n } = useTranslation();
  const countryName = (() => {
    try {
      return new Intl.DisplayNames([i18n.language], { type: 'region' }).of(country) ?? country;
    } catch {
      return country;
    }
  })();
  const continentName = continent && CONTINENT_KEYS[continent] ? t(`cards.events.continent.${CONTINENT_KEYS[continent]}`) : '';
  const scope = (m: RankMode) =>
    m === 'country' ? t('cards.events.inCountry', { name: countryName, of: ofCountryFr(countryName) }) : m === 'continent' ? t('cards.events.inContinent', { name: continentName }) : t('cards.events.inWorld');
  const chip = (m: RankMode) => (m === 'pct' ? t('cards.events.mode.pct') : m === 'country' ? countryName : m === 'continent' ? continentName : t('cards.events.mode.world'));
  return { scope, chip };
}
