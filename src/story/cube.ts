import { cardChapter, type CardSpec } from './build';

/**
 * La story est un cube : chaque chapitre est une face, chaque carte une case
 * de cette face (dans l'ordre de lecture). L'intro montre le cube entier,
 * mélangé ; au récap, il est résolu.
 */

export const STICKER_COLORS = {
  white: '#F6F4EE',
  yellow: '#FFD23F',
  red: '#FF4D3D',
  orange: '#FF8A1F',
  blue: '#2457E6',
  green: '#21C16B',
} as const;
const { white, yellow, red, orange, blue, green } = STICKER_COLORS;
const PALETTE = [white, yellow, red, orange, blue, green];

/**
 * Couleur de la case d'une carte : son fond, ou son accent quand le fond est
 * sombre (une case noire ressemblerait à un trou dans le cube).
 */
export function stickerColor(card: CardSpec): string {
  switch (card.id) {
    case 'competitions':
    case 'homeVsComp':
      return red;
    case 'seniority':
    case 'community':
    case 'records':
    case 'drills':
      return yellow;
    case 'route':
    case 'marathon':
      return blue;
    case 'biggest':
    case 'training':
    case 'invite':
    case 'month':
      return orange;
    case 'staff':
    case 'when':
    case 'progress':
      return green;
    case 'highlight': {
      const h = card.season.highlight;
      if (h?.type !== 'record') return red;
      return h.record === 'NR' ? green : h.record === 'WR' ? red : yellow;
    }
    default:
      // intro, épreuves, plus grosse progression (fond sombre, accent blanc), récap.
      return white;
  }
}

export interface CubeFace {
  chapter: string;
  /** Les 9 cases, de gauche à droite et de haut en bas. */
  stickers: string[];
  /** Index des cartes de la face, dans l'ordre de la story. */
  cards: number[];
}

export interface CubeLayout {
  faces: CubeFace[];
  /** Pour chaque carte : sa face (-1 pour l'intro, hors du cube) et sa case. */
  byCard: { face: number; slot: number }[];
  /** Face du récap, résolue en dernier, ou -1. */
  recapFace: number;
}

/** Suite pseudo-aléatoire fixe (mulberry32) : le même mélange à chaque affichage. */
export function picker<T>(items: readonly T[], seed: number): () => T {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return items[((t ^ (t >>> 14)) >>> 0) % items.length]!;
  };
}

/** Une face mélangée, pour les cases sans carte et les faces sans chapitre. */
export function scrambled(seed: number): string[] {
  const next = picker(PALETTE, 101 + seed * 7);
  return Array.from({ length: 9 }, next);
}

/** Cases occupées par n cartes : la case centrale pour une carte seule, sinon dans l'ordre de lecture. */
export function slotsFor(n: number): number[] {
  return n === 1 ? [4] : Array.from({ length: Math.min(n, 9) }, (_, i) => i);
}

export function cubeLayout(cards: readonly CardSpec[]): CubeLayout {
  const faces: CubeFace[] = [];
  const byCard: CubeLayout['byCard'] = [];
  cards.forEach((card, i) => {
    if (card.id === 'intro') return;
    const chapter = cardChapter(card.id);
    const last = faces[faces.length - 1];
    // Plus de 9 cartes dans un chapitre (jamais aujourd'hui) : une nouvelle face.
    if (last && last.chapter === chapter && last.cards.length < 9) last.cards.push(i);
    else faces.push({ chapter, stickers: [], cards: [i] });
  });
  faces.forEach((face, f) => {
    face.stickers = scrambled(f);
    slotsFor(face.cards.length).forEach((slot, k) => {
      face.stickers[slot] = stickerColor(cards[face.cards[k]!]!);
    });
  });
  cards.forEach((card, i) => {
    if (card.id === 'intro') {
      byCard[i] = { face: -1, slot: 4 };
      return;
    }
    const f = faces.findIndex((x) => x.cards.includes(i));
    const face = faces[f]!;
    byCard[i] = { face: f, slot: slotsFor(face.cards.length)[face.cards.indexOf(i)]! };
  });
  const recapFace = faces.findIndex((f) => f.chapter === 'recap');
  return { faces, byCard, recapFace };
}

/**
 * Couleurs du cube résolu, selon la position d'une face par rapport à celle
 * du récap (blanche) : à gauche, à droite, derrière, dessus, dessous.
 */
export function solvedColor(position: number | 'top' | 'bottom'): string {
  if (position === 'top') return blue;
  if (position === 'bottom') return green;
  const p = ((position % 4) + 4) % 4;
  return [white, red, yellow, orange][p]!;
}
