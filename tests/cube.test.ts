import { describe, expect, it } from 'vitest';
import type { CardSpec } from '../src/story/build';
import { cell, cubeLayout, PATH, scrambledCube, screenColors, IDENTITY, slotsFor, SNAKE, STICKER_COLORS as C } from '../src/story/cube';
import { coverCamera, faceCamera } from '../src/story/CubeScene';

const card = (id: CardSpec['id']) => ({ id }) as CardSpec;

describe('le cube mélangé', () => {
  it('le mélange du 2.51 de Xuanyi : coin orange en haut à gauche de la face verte', () => {
    const f = screenColors(scrambledCube(), 'F', IDENTITY);
    expect(f).toEqual([C.O, C.G, C.R, C.R, C.G, C.W, C.R, C.B, C.Y]);
  });

  it('un cube intact reste intact, et (R U R′ U′) × 6 revient au départ', () => {
    const solved = scrambledCube('');
    expect(new Set(screenColors(solved, 'F', IDENTITY))).toEqual(new Set([C.G]));
    const sexy = scrambledCube(Array(6).fill("R U R' U'").join(' '));
    expect([...sexy].sort()).toEqual([...solved].sort());
  });

  it('chaque couleur apparaît 9 fois', () => {
    const counts = new Map<string, number>();
    for (const c of scrambledCube().values()) counts.set(c, (counts.get(c) ?? 0) + 1);
    expect([...counts.values()]).toEqual([9, 9, 9, 9, 9, 9]);
  });
});

describe('la story en cube', () => {
  const ids = ['intro', 'competitions', 'seniority', 'route', 'biggest', 'community', 'events', 'records', 'jump', 'recap'] as const;
  const cards = ids.map((id) => card(id));
  const layout = cubeLayout(cards);

  it('une face par chapitre en commençant par la verte, le récap sur la face suivante', () => {
    expect(layout.faces.map((f) => [f.chapter, f.face])).toEqual([['comps', 'F'], ['people', 'R'], ['results', 'B'], ['recap', 'U']]);
    expect(layout.byCard[0]).toEqual({ face: -1, slot: 4 });
    expect(layout.byCard[9]).toEqual({ face: 3, slot: -1 });
    expect(layout.recapColors).toHaveLength(9);
  });

  it('les cartes suivent le serpentin et prennent la couleur de leur case', () => {
    expect(layout.byCard.slice(1, 5).map((b) => b.slot)).toEqual([0, 1, 2, 5]);
    expect([1, 2, 3, 4].map(layout.colorOf)).toEqual([C.O, C.G, C.R, C.W]);
    expect(layout.byCard[5]).toEqual({ face: 1, slot: 4 });
    expect(layout.colorOf(0)).toBeNull();
    expect(layout.colorOf(9)).toBeNull();
  });

  it('serpentin : chaque case touche la précédente', () => {
    for (let i = 1; i < 9; i++) {
      const a = cell(SNAKE[i - 1]!);
      const b = cell(SNAKE[i]!);
      expect(Math.abs(a.col - b.col) + Math.abs(a.row - b.row)).toBe(1);
    }
    expect(slotsFor(1)).toEqual([4]);
  });

  it('chaque face du parcours est voisine de la précédente, toutes différentes', () => {
    expect(new Set(PATH).size).toBe(6);
    const opposite = { U: 'D', D: 'U', F: 'B', B: 'F', R: 'L', L: 'R' } as const;
    for (let i = 1; i < PATH.length; i++) expect(opposite[PATH[i - 1]!]).not.toBe(PATH[i]);
    for (const f of layout.faces.slice(0, -1)) expect(f.next).not.toBeNull();
  });

  it('la face suivante, une fois tournée devant, a les couleurs prévues', () => {
    const [a, b] = layout.faces;
    expect(b!.colors).toEqual(screenColors(scrambledCube(), b!.face, b!.base));
    expect(a!.next).toEqual({ axis: 'y', deg: -90 });
  });

  it('caméras : une case couvre la carte, la face se pose sur un carré', () => {
    expect(coverCamera(4).x).toBeCloseTo(0);
    expect(coverCamera(0).x).toBeGreaterThan(0);
    const f = faceCamera({ cx: 202.5, cy: 400, size: 349 });
    expect(f.x).toBeCloseTo(0);
    expect(f.y).toBeCloseTo(40);
  });
});

describe('easter egg : la vraie résolution du 2.51', async () => {
  const { applyMove, cubeStickers, invertMoves, parseMoves, RECORD_SOLUTION, isRotation } = await import('../src/story/cube');
  const solved = (st: ReturnType<typeof cubeStickers>) => {
    // Chaque face (normale) n'a plus qu'une couleur, quelle que soit l'orientation finale.
    const byNormal = new Map<string, Set<string>>();
    for (const k of st) byNormal.set(String(k.n), (byNormal.get(String(k.n)) ?? new Set()).add(k.c));
    return [...byNormal.values()].every((c) => c.size === 1);
  };

  it('la solution de Xuanyi (reco.nz) résout le mélange', () => {
    const s = cubeStickers();
    expect(solved(s)).toBe(false);
    for (const m of parseMoves(RECORD_SOLUTION.inspection)) applyMove(s, m);
    for (const step of RECORD_SOLUTION.steps) for (const m of parseMoves(step.moves)) applyMove(s, m);
    expect(solved(s)).toBe(true);
  });

  it('32 coups en 2.51 s, les rotations à part', () => {
    const moves = RECORD_SOLUTION.steps.flatMap((st) => parseMoves(st.moves));
    expect(moves.filter((m) => !isRotation(m))).toHaveLength(32);
    expect(RECORD_SOLUTION.steps.reduce((a, st) => a + st.ms, 0)).toBe(2510);
  });

  it('lit les mouvements larges, primes et doubles', () => {
    expect(parseMoves("r' Rw U2' x")).toEqual([{ name: 'r', turns: 3 }, { name: 'r', turns: 1 }, { name: 'U', turns: 2 }, { name: 'x', turns: 1 }]);
    expect(invertMoves(parseMoves("R U' F2"))).toEqual([{ name: 'F', turns: 2 }, { name: 'U', turns: 1 }, { name: 'R', turns: 3 }]);
  });

  it('M = r′ R, x = r L′ : les conventions des tranches et rotations tiennent', () => {
    const a = cubeStickers();
    const b = cubeStickers();
    for (const m of parseMoves("M")) applyMove(a, m);
    for (const m of parseMoves("r' R")) applyMove(b, m);
    const sig = (x: typeof a) => x.map((k) => `${k.p}|${k.n}|${k.c}`).sort();
    expect(sig(a)).toEqual(sig(b));
    const c = cubeStickers();
    const d = cubeStickers();
    for (const m of parseMoves("x")) applyMove(c, m);
    for (const m of parseMoves("r L'")) applyMove(d, m);
    expect(sig(c)).toEqual(sig(d));
  });
});
