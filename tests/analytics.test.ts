import { describe, expect, it } from 'vitest';
import { anonymizeUrl } from '../src/lib/analytics';

describe("mesure d'audience", () => {
  it("n'envoie ni le code de connexion WCA ni les paramètres", () => {
    expect(anonymizeUrl('https://cubingrewind.com/callback?code=abc123&state=xyz')).toBe('https://cubingrewind.com/callback');
    expect(anonymizeUrl('https://cubingrewind.com/?devExport=/local/a.txt#top')).toBe('https://cubingrewind.com/');
  });

  it('regroupe les liens partagés sans noter le WCA ID', () => {
    expect(anonymizeUrl('https://cubingrewind.com/2023BLIN01')).toBe('https://cubingrewind.com/[wcaId]');
    expect(anonymizeUrl('https://cubingrewind.com/2023blin01/?utm_source=discord')).toBe('https://cubingrewind.com/[wcaId]');
    expect(anonymizeUrl('https://cubingrewind.com/')).toBe('https://cubingrewind.com/');
    expect(anonymizeUrl('https://cubingrewind.com/n-importe-quoi')).toBe('https://cubingrewind.com/n-importe-quoi');
  });
});
