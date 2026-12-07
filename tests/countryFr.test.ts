import { describe, expect, it } from 'vitest';
import { ofCountryFr } from '../src/lib/countryFr';

describe('ofCountryFr', () => {
  it('choisit de, du, des ou d\'', () => {
    expect(['France', 'Japon', 'États-Unis', 'Espagne', 'Mexique', 'Corée du Sud', 'Royaume-Uni', 'Singapour', 'Iran', 'Canada', 'Chine'].map(ofCountryFr)).toEqual([
      'de France', 'du Japon', 'des États-Unis', "d'Espagne", 'du Mexique', 'de Corée du Sud', 'du Royaume-Uni', 'de Singapour', "d'Iran", 'du Canada', 'de Chine',
    ]);
  });
});
