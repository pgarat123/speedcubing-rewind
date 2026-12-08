import { describe, expect, it } from 'vitest';
import type { CardSpec } from '../src/story/build';
import { cubeLayout, slotsFor, solvedColor, STICKER_COLORS } from '../src/story/cube';
import { coverCamera } from '../src/story/CubeScene';

const card = (id: CardSpec['id']) => ({ id }) as CardSpec;

describe('la story en cube', () => {
  const cards = ['intro', 'competitions', 'seniority', 'route', 'community', 'events', 'records', 'jump', 'recap'].map((id) => card(id as CardSpec['id']));
  const layout = cubeLayout(cards);

  it('une face par chapitre, l’intro hors du cube', () => {
    expect(layout.faces.map((f) => f.chapter)).toEqual(['comps', 'people', 'results', 'recap']);
    expect(layout.byCard[0]).toEqual({ face: -1, slot: 4 });
    expect(layout.recapFace).toBe(3);
  });

  it('les cartes occupent les cases dans l’ordre de lecture, une carte seule au centre', () => {
    expect(layout.byCard.slice(1, 4)).toEqual([{ face: 0, slot: 0 }, { face: 0, slot: 1 }, { face: 0, slot: 2 }]);
    expect(layout.byCard[4]).toEqual({ face: 1, slot: 4 });
    expect(layout.byCard[8]).toEqual({ face: 3, slot: 4 });
    expect(slotsFor(4)).toEqual([0, 1, 2, 3]);
  });

  it('chaque case prend la couleur de sa carte, le reste est mélangé', () => {
    const f = layout.faces[0]!;
    expect(f.stickers).toHaveLength(9);
    expect(f.stickers.slice(0, 3)).toEqual([STICKER_COLORS.red, STICKER_COLORS.yellow, STICKER_COLORS.blue]);
    expect(cubeLayout(cards).faces[0]!.stickers).toEqual(f.stickers);
  });

  it('cube résolu : face du récap blanche, faces opposées distinctes', () => {
    expect(solvedColor(0)).toBe(STICKER_COLORS.white);
    expect(new Set([0, 1, 2, 3].map(solvedColor)).size).toBe(4);
    expect(solvedColor(-1)).toBe(solvedColor(3));
  });

  it('plongé dans une case, elle couvre toute la carte', () => {
    const c = coverCamera(4);
    expect(c.x).toBeCloseTo(0);
    expect(c.y).toBeCloseTo(0);
    expect(c.s).toBeGreaterThan(8);
    const tl = coverCamera(0);
    expect(tl.x).toBeGreaterThan(0);
    expect(tl.y).toBeGreaterThan(0);
  });
});
