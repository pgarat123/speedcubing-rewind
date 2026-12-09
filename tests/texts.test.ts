import i18next from 'i18next';
import { describe, expect, it } from 'vitest';
import en from '../src/i18n/en.json';
import fr from '../src/i18n/fr.json';
import { firstNameOf } from '../src/lib/names';

const translator = async (lng: 'fr' | 'en') => {
  const i = i18next.createInstance();
  await i.init({ resources: { fr: { translation: fr }, en: { translation: en } }, lng, interpolation: { escapeValue: false } });
  return i.t.bind(i);
};
// Espaces insécables (séparateur de milliers en français) remplacés par une espace simple pour comparer.
const plain = (s: string) => s.replace(/[  ]/g, ' ');

describe('accords et nombres des textes', () => {
  it('accorde chaque nombre de la carte Année off', async () => {
    const t = await translator('fr');
    expect([t('cards.offYear.careerComps', { count: 1 }), t('cards.offYear.careerMedals', { count: 1 }), t('cards.offYear.careerRecords', { count: 1 })]).toEqual(['1 compétition', '1 médaille', '1 record']);
    expect(t('cards.offYear.careerMedals', { count: 3 })).toBe('3 médailles');
    const te = await translator('en');
    expect([te('cards.offYear.careerMedals', { count: 1 }), te('cards.offYear.careerRecords', { count: 2 })]).toEqual(['1 medal', '2 records']);
  });

  it('accorde « 1 solve » dans la comparaison de temps', async () => {
    const t = await translator('fr');
    expect(t('cards.training.compare', { count: 1, a: '1', ea: 'FMC', b: '300', eb: '2x2' })).toBe('1 solve de FMC a pris plus de temps que tes 300 solves de 2x2.');
    const te = await translator('en');
    expect(te('cards.training.compare', { count: 1, a: '1', ea: 'FMC', b: '300', eb: '2x2' })).toBe('1 solve of FMC took longer than your 300 solves of 2x2.');
  });

  it('sépare les milliers dans les compteurs de solves', async () => {
    const t = await translator('fr');
    expect(plain(t('sessions.solves', { count: 2478 }))).toBe('2 478 solves');
    expect(plain(t('cards.training.drillSolves', { count: 2478 }))).toBe('2 478 solves de drill');
    expect(t('sessions.solves', { count: 1 })).toBe('1 solve');
    const te = await translator('en');
    expect(te('cards.training.drillSolves', { count: 2478 })).toBe('2,478 drill solves');
    expect(te('depot.duplicates', { count: 3733, year: 2026 })).toBe('3,733 solves from 2026 were in several files: they count once.');
  });
});

describe('prénom tiré du nom WCA', () => {
  it('prend le premier mot, sans la transcription', () => {
    expect(firstNameOf('Julien Blin')).toBe('Julien');
    expect(firstNameOf('Yusheng Du (杜宇生)')).toBe('Yusheng');
    expect(firstNameOf('Pruetthanai Kositvanitviroon (พฤทธ์ธนัย โฆษิตวาณิชวิรุฬห์)')).toBe('Pruetthanai');
    expect(firstNameOf('Mohammad Dzulhusnee Haji Shamsol Iskandar Haris Faudillah')).toBe('Mohammad');
    expect(firstNameOf('')).toBe('');
  });

  it('saute titres et Muhammad de tête dans un nom malais', () => {
    expect(firstNameOf('Che Wan Muhammad Afiq Izzulhaq Bin Che Wan Muhammad Shamsul Haq')).toBe('Afiq');
    expect(firstNameOf('Che Wan Muhammad Daniyal Haq Bin Che Wan Muhammad Shamsulhaq')).toBe('Daniyal');
    expect(firstNameOf('Muhammad bin Abdullah')).toBe('Muhammad');
    expect(firstNameOf('Siti Nurhaliza binti Tarudin')).toBe('Siti');
    expect(firstNameOf('Nik Ahmad Faris bin Nik Ismail')).toBe('Ahmad');
  });
});
