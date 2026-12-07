/**
 * Complément « de + pays » en français : « de France », « du Japon »,
 * « des États-Unis », « d'Espagne ». Règle usuelle (féminin en -e, masculin
 * sinon) avec les exceptions courantes chez les pays de la WCA.
 */
const PLURAL = new Set(['États-Unis', 'Pays-Bas', 'Philippines', 'Émirats arabes unis', 'Comores', 'Maldives', 'Seychelles', 'Bahamas', 'Fidji']);
/** Masculins en -e : « du Mexique ». */
const MASC_E = new Set(['Royaume-Uni', 'Mexique', 'Cambodge', 'Mozambique', 'Zimbabwe', 'Belize', 'Suriname']);
/** Sans article : villes-États et îles (« de Singapour », « de Cuba »). */
const NO_ARTICLE = new Set(['Hong Kong', 'Taïwan', 'Taiwan', 'Singapour', 'Macao', 'Cuba', 'Madagascar', 'Monaco', 'Chypre', 'Malte', 'Bahreïn', 'Israël', 'Oman', 'Porto Rico', 'Maurice']);

export function ofCountryFr(name: string): string {
  const vowel = /^[AEIOUYÉÈÊÂÎÔaeiouyéèêâîô]/.test(name);
  if (PLURAL.has(name)) return `des ${name}`;
  if (NO_ARTICLE.has(name) || /^(?:RAS|Région)/.test(name)) return vowel ? `d'${name}` : `de ${name}`;
  if (vowel) return `d'${name}`;
  // Noms composés : on regarde le premier mot (« Corée du Sud », « Royaume-Uni »).
  const head = name.split(/[\s-]/)[0]!;
  if (head.endsWith('e') && !MASC_E.has(name)) return `de ${name}`;
  return `du ${name}`;
}
