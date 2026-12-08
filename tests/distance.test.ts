import { describe, expect, it } from 'vitest';
import { cubesEndToEnd } from '../src/story/distance';

describe('distance en 3x3', () => {
  it('compte les cubes de 57 mm mis bout à bout', () => {
    expect(cubesEndToEnd(0.057)).toBe(1000);
    expect(cubesEndToEnd(17_688)).toBe(310_315_789);
  });
});
