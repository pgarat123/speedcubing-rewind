import { describe, expect, it } from 'vitest';
import { cityDetail, parseCityQuery, rankCities, type GeoResult } from '../src/lib/geo';

// Réponse réelle d'Open-Meteo pour « Massy », réduite.
const massy: GeoResult[] = [
  { name: 'Massy', admin1: 'province de Djalal-Abad', country: 'Kirghizistan', country_code: 'KG', latitude: 41, longitude: 72 },
  { name: 'Massy', admin1: 'Île-de-France', admin2: 'Essonne', country: 'France', country_code: 'FR', latitude: 48.73, longitude: 2.27, postcodes: ['91300'] },
  { name: 'Massy', admin1: 'Normandie', admin2: 'Seine-Maritime', country: 'France', country_code: 'FR', latitude: 49.68, longitude: 1.4, postcodes: ['76270'] },
];

describe('recherche de ville', () => {
  it('sépare un nom et un début de code postal', () => {
    expect(parseCityQuery('Massy 91')).toEqual({ name: 'Massy', postcodePrefix: '91' });
    expect(parseCityQuery('Massy (91)')).toEqual({ name: 'Massy', postcodePrefix: '91' });
    expect(parseCityQuery('91300')).toEqual({ name: '91300', postcodePrefix: null });
    expect(parseCityQuery('  Lyon  ')).toEqual({ name: 'Lyon', postcodePrefix: null });
  });

  it('met en tête le pays du profil', () => {
    expect(rankCities(massy, parseCityQuery('Massy'), 'FR').map((r) => r.admin2 ?? r.country_code)).toEqual(['Essonne', 'Seine-Maritime', 'KG']);
    expect(rankCities(massy, parseCityQuery('Massy'), null)[0]!.country_code).toBe('KG');
  });

  it('garde seulement les villes du code postal donné', () => {
    expect(rankCities(massy, parseCityQuery('Massy 91'), null).map((r) => r.admin2)).toEqual(['Essonne']);
    // Code qui ne correspond à rien : on ne vide pas la liste.
    expect(rankCities(massy, parseCityQuery('Massy 13'), null)).toHaveLength(3);
  });

  it('décrit la ville sans répétition', () => {
    expect(cityDetail(massy[1]!)).toBe('Essonne, Île-de-France, France');
    expect(cityDetail({ name: 'Paris', admin1: 'Île-de-France', admin2: 'Paris', country: 'France', latitude: 0, longitude: 0 })).toBe('Paris, Île-de-France, France');
  });
});
