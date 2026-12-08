import { cardChapter, type CardSpec } from './build';

/**
 * La story est un cube, mélangé avec le mélange du record du monde de
 * Xuanyi Geng (2.51). Chaque chapitre est une face, chaque carte une case de
 * cette face, et la carte prend la couleur de sa case. On commence par la
 * face verte (devant, orientation WCA : blanc dessus), coin en haut à gauche ;
 * on parcourt une face en serpentin (1 2 3, 6 5 4, 7 8 9) ; le récap prend
 * la face suivante en entier, ses 9 cases font sa grille.
 *
 * Repère CSS : x vers la droite, y vers le bas, z vers l'écran.
 */

export const SCRAMBLE = "B2 D2 B2 D R2 U' F2 D' U' B' D2 B2 U2 R2 D F D' F2 R";

export const STICKER_COLORS = {
  W: '#F6F4EE',
  Y: '#FFD23F',
  R: '#FF4D3D',
  O: '#FF8A1F',
  B: '#2457E6',
  G: '#21C16B',
} as const;
export type ColorKey = keyof typeof STICKER_COLORS;

export type FaceId = 'U' | 'D' | 'F' | 'B' | 'R' | 'L';
export type Vec = [number, number, number];
/** Matrice de rotation 3 × 3 (lignes), appliquée aux vecteurs colonnes. */
export type Mat = [Vec, Vec, Vec];

const NORMALS: Record<FaceId, Vec> = { U: [0, -1, 0], D: [0, 1, 0], F: [0, 0, 1], B: [0, 0, -1], R: [1, 0, 0], L: [-1, 0, 0] };
/** Couleurs du cube résolu, orientation WCA (blanc dessus, vert devant). */
const SOLVED: Record<FaceId, ColorKey> = { U: 'W', D: 'Y', F: 'G', B: 'B', R: 'R', L: 'O' };

const cosSin = (deg: number) => [Math.round(Math.cos((deg * Math.PI) / 180)), Math.round(Math.sin((deg * Math.PI) / 180))] as const;
/** Mêmes conventions que rotateX / rotateY / rotateZ en CSS. */
export function rot(axis: 'x' | 'y' | 'z', deg: number): Mat {
  const [c, s] = cosSin(deg);
  if (axis === 'x') return [[1, 0, 0], [0, c, -s], [0, s, c]];
  if (axis === 'y') return [[c, 0, s], [0, 1, 0], [-s, 0, c]];
  return [[c, -s, 0], [s, c, 0], [0, 0, 1]];
}
export const IDENTITY: Mat = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const apply = (m: Mat, v: Vec): Vec => [0, 1, 2].map((i) => m[i]![0] * v[0] + m[i]![1] * v[1] + m[i]![2] * v[2]) as Vec;
export const mul = (a: Mat, b: Mat): Mat => [0, 1, 2].map((i) => [0, 1, 2].map((j) => a[i]![0] * b[0]![j]! + a[i]![1] * b[1]![j]! + a[i]![2] * b[2]![j]!)) as Mat;
const key = (p: Vec, n: Vec) => `${p.join(',')}|${n.join(',')}`;

/**
 * Quart de tour horaire de chaque mouvement, vu de l'extérieur : axe de
 * rotation (CSS), couches qui tournent (coordonnée sur cet axe), angle.
 * Faces (R), mouvements larges (r ou Rw), tranches (M, E, S) et rotations du
 * cube entier (x, y, z).
 */
type Spec = { axis: 'x' | 'y' | 'z'; index: 0 | 1 | 2; layers: number[]; deg: number };
const spec = (axis: Spec['axis'], layers: number[], deg: number): Spec => ({ axis, index: axis === 'x' ? 0 : axis === 'y' ? 1 : 2, layers, deg });
const ALL = [-1, 0, 1];
export const MOVE_SPEC: Record<string, Spec> = {
  U: spec('y', [-1], -90),
  D: spec('y', [1], 90),
  R: spec('x', [1], 90),
  L: spec('x', [-1], -90),
  F: spec('z', [1], 90),
  B: spec('z', [-1], -90),
  u: spec('y', [-1, 0], -90),
  d: spec('y', [1, 0], 90),
  r: spec('x', [1, 0], 90),
  l: spec('x', [-1, 0], -90),
  f: spec('z', [1, 0], 90),
  b: spec('z', [-1, 0], -90),
  M: spec('x', [0], -90),
  E: spec('y', [0], 90),
  S: spec('z', [0], 90),
  x: spec('x', ALL, 90),
  y: spec('y', ALL, -90),
  z: spec('z', ALL, 90),
};

export interface Sticker {
  p: Vec;
  n: Vec;
  c: ColorKey;
}

/** Un mouvement : son nom (R, r, M, x…) et le nombre de quarts de tour horaires (1, 2 ou 3 = prime). */
export interface Move {
  name: string;
  turns: 1 | 2 | 3;
}

/** "R U2' Rw x'" → mouvements. Rw s'écrit aussi r. */
export function parseMoves(alg: string): Move[] {
  return alg
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((tok) => {
      const m = /^([UDRLFBudrlfbMESxyz])(w?)(2?)('?)$/.exec(tok);
      if (!m) throw new Error(`Mouvement inconnu : ${tok}`);
      const name = m[2] ? m[1]!.toLowerCase() : m[1]!;
      return { name, turns: m[3] ? 2 : m[4] ? 3 : 1 };
    });
}

/** Rotation du cube entier (x, y, z) : pas un coup de la résolution. */
export const isRotation = (m: Move) => m.name === 'x' || m.name === 'y' || m.name === 'z';

/** L'inverse d'une suite de mouvements : elle défait le mélange. */
export const invertMoves = (moves: readonly Move[]): Move[] => [...moves].reverse().map((m) => ({ name: m.name, turns: (4 - m.turns) as Move['turns'] }));

/** Rotation CSS d'un mouvement : axe, couches, angle (un prime tourne de -90°, pas de 270°). */
export function turnOf(m: Move): { axis: Spec['axis']; index: Spec['index']; layers: number[]; deg: number } {
  const s = MOVE_SPEC[m.name]!;
  return { axis: s.axis, index: s.index, layers: s.layers, deg: m.turns === 3 ? -s.deg : s.deg * m.turns };
}

/** Applique un mouvement aux stickers (en place). */
export function applyMove(stickers: Sticker[], move: Move): void {
  const t = turnOf(move);
  const m = rot(t.axis, t.deg);
  for (const s of stickers) {
    if (!t.layers.includes(s.p[t.index])) continue;
    s.p = apply(m, s.p);
    s.n = apply(m, s.n);
  }
}

/**
 * La vraie résolution du 2.51 de Xuanyi Geng (record du monde, Guangzhou
 * Grand Open 2026), reconstruite par Stewy sur reco.nz (solve 14240), avec
 * les temps de chaque étape.
 */
export const RECORD_SOLUTION = {
  inspection: "x' z'",
  steps: [
    { moves: "U' r' R2 U' R2' D' R2 U R' U' D'", ms: 870 }, // xxcross
    { moves: "R' U' R", ms: 190 }, // 3e paire
    { moves: "L' U' L", ms: 170 }, // 4e paire, ZBLS
    { moves: "R' U R U R' U2' R U R D R' U2 R D' R'", ms: 1280 }, // ZBLL
  ],
};

/** Les 54 stickers d'un cube résolu (orientation WCA), puis mélangé. */
export function cubeStickers(scramble = SCRAMBLE): Sticker[] {
  const stickers: Sticker[] = [];
  for (const f of Object.keys(NORMALS) as FaceId[]) {
    const n = NORMALS[f];
    const ax = n.findIndex((v) => v !== 0);
    const others = [0, 1, 2].filter((i) => i !== ax);
    for (const a of [-1, 0, 1]) {
      for (const b of [-1, 0, 1]) {
        const p: Vec = [0, 0, 0];
        p[ax] = n[ax]!;
        p[others[0]!] = a;
        p[others[1]!] = b;
        stickers.push({ p, n, c: SOLVED[f] });
      }
    }
  }
  for (const mv of parseMoves(scramble)) applyMove(stickers, mv);
  return stickers;
}

/** Couleur de chaque sticker du cube après le mélange, par position et normale. */
export function scrambledCube(scramble = SCRAMBLE): Map<string, ColorKey> {
  return new Map(cubeStickers(scramble).map((s) => [key(s.p, s.n), s.c]));
}

/** La face vers laquelle pointe une normale. */
export function faceOf(n: Vec): FaceId {
  return (Object.keys(NORMALS) as FaceId[]).find((f) => NORMALS[f].every((v, i) => v === n[i]))!;
}

/** Rotation qui place chaque face devant, telle que la scène 3D la dessine. */
export const FACE_TRANSFORM: Record<FaceId, Mat> = {
  F: IDENTITY,
  B: rot('y', 180),
  R: rot('y', 90),
  L: rot('y', -90),
  U: rot('x', 90),
  D: rot('x', -90),
};

/** Les 9 couleurs d'une face dans l'ordre de ses cases dans la scène (avant toute rotation du cube). */
export function localColors(cube: Map<string, ColorKey>, face: FaceId): string[] {
  const m = FACE_TRANSFORM[face];
  const n = NORMALS[face];
  return Array.from({ length: 9 }, (_, i) => STICKER_COLORS[cube.get(key(apply(m, [(i % 3) - 1, Math.floor(i / 3) - 1, 1]), n))!]);
}

/** Les 9 couleurs d'une face telle qu'on la voit de face avec l'orientation `base`, de gauche à droite et de haut en bas. */
export function screenColors(cube: Map<string, ColorKey>, face: FaceId, base: Mat): string[] {
  const out: string[] = Array(9).fill('');
  const n = NORMALS[face];
  for (const [k, c] of cube) {
    const [ps, ns] = k.split('|');
    if (ns !== n.join(',')) continue;
    const s = apply(base, ps!.split(',').map(Number) as Vec);
    out[(s[1] + 1) * 3 + (s[0] + 1)] = STICKER_COLORS[c];
  }
  return out;
}

/** Ordre des faces : chacune touche la précédente, le cube tourne d'un quart de tour à chaque chapitre. */
export const PATH: FaceId[] = ['F', 'R', 'B', 'U', 'L', 'D'];
/** Parcours d'une face en serpentin : chaque carte est voisine de la précédente. */
export const SNAKE = [0, 1, 2, 5, 4, 3, 6, 7, 8];

/** Quart de tour (autour d'un axe de l'écran) qui amène devant une face voisine. */
export interface Turn {
  axis: 'x' | 'y';
  deg: number;
}

function turnTo(base: Mat, face: FaceId): Turn {
  const [x, y] = apply(base, NORMALS[face]);
  if (x === 1) return { axis: 'y', deg: -90 };
  if (x === -1) return { axis: 'y', deg: 90 };
  if (y === -1) return { axis: 'x', deg: -90 };
  return { axis: 'x', deg: 90 };
}

export interface CubeFace {
  chapter: string;
  face: FaceId;
  /** Orientation du cube quand cette face est devant. */
  base: Mat;
  /** Couleurs vues de face, de gauche à droite et de haut en bas. */
  colors: string[];
  cards: number[];
  /** Case de chaque carte (index dans `colors`), -1 pour le récap qui prend toute la face. */
  slots: number[];
  /** Quart de tour pour passer à la face suivante. */
  next: Turn | null;
}

export interface CubeLayout {
  faces: CubeFace[];
  /** Pour chaque carte : sa face (-1 pour l'intro, hors du cube) et sa case (-1 : toute la face). */
  byCard: { face: number; slot: number }[];
  /** Couleurs des 6 faces dans la scène, avant rotation. */
  local: Record<FaceId, string[]>;
  /** Couleur de fond de chaque carte (celle de sa case), null pour l'intro et le récap. */
  colorOf: (index: number) => string | null;
  /** Les 9 couleurs de la grille du récap, ou null sans récap. */
  recapColors: string[] | null;
}

/** Cases occupées par n cartes : la case centrale pour une carte seule, sinon en serpentin. */
export function slotsFor(n: number): number[] {
  return n === 1 ? [4] : SNAKE.slice(0, Math.min(n, 9));
}

export function cubeLayout(cards: readonly CardSpec[]): CubeLayout {
  const cube = scrambledCube();
  const groups: { chapter: string; cards: number[] }[] = [];
  cards.forEach((card, i) => {
    if (card.id === 'intro') return;
    const chapter = cardChapter(card.id);
    const last = groups[groups.length - 1];
    // Au-delà de 6 faces (jamais aujourd'hui) ou de 9 cartes, on reste sur la dernière face.
    if (last && (last.chapter === chapter || groups.length === PATH.length) && last.cards.length < 9) last.cards.push(i);
    else groups.push({ chapter, cards: [i] });
  });
  const faces: CubeFace[] = [];
  let base = IDENTITY;
  groups.forEach((g, k) => {
    const face = PATH[k]!;
    const isRecap = g.chapter === 'recap';
    faces.push({ chapter: g.chapter, face, base, colors: screenColors(cube, face, base), cards: g.cards, slots: isRecap ? g.cards.map(() => -1) : slotsFor(g.cards.length), next: null });
    const nextFace = PATH[k + 1];
    if (nextFace && k < groups.length - 1) {
      const t = turnTo(base, nextFace);
      faces[k]!.next = t;
      base = mul(rot(t.axis, t.deg), base);
    }
  });
  const byCard: CubeLayout['byCard'] = cards.map(() => ({ face: -1, slot: 4 }));
  faces.forEach((f, k) => f.cards.forEach((c, j) => (byCard[c] = { face: k, slot: f.slots[j]! })));
  const local = Object.fromEntries((Object.keys(NORMALS) as FaceId[]).map((f) => [f, localColors(cube, f)])) as Record<FaceId, string[]>;
  const recap = faces.find((f) => f.chapter === 'recap');
  return {
    faces,
    byCard,
    local,
    colorOf: (i) => {
      const b = byCard[i];
      if (!b || b.face < 0 || b.slot < 0) return null;
      return faces[b.face]!.colors[b.slot]!;
    },
    recapColors: recap ? recap.colors : null,
  };
}

/** Position d'une case dans la grille : colonne et ligne de 0 à 2. */
export const cell = (slot: number) => ({ col: slot % 3, row: Math.floor(slot / 3) });

/** matrix3d CSS d'une rotation (colonnes d'abord). */
export function matrix3d(m: Mat): string {
  return `matrix3d(${m[0][0]},${m[1][0]},${m[2][0]},0,${m[0][1]},${m[1][1]},${m[2][1]},0,${m[0][2]},${m[1][2]},${m[2][2]},0,0,0,0,1)`;
}
