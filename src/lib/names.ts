/**
 * Prénom tiré d'un nom WCA, pour s'adresser à la personne (« Julien, voici ton
 * année »). Par défaut, le premier mot, sans la transcription entre parenthèses
 * (« Yusheng Du (杜宇生) » donne « Yusheng »).
 *
 * Nom malais (« … bin … », « … binti … ») : on saute les titres héréditaires
 * (Che Wan, Nik, Tengku…) puis un Muhammad de tête, qu'on n'utilise pas pour
 * appeler quelqu'un : « Che Wan Muhammad Afiq Izzulhaq Bin … » donne « Afiq ».
 */
const MALAY_PATRONYM = /\s(?:bin|binti|bte|bt)\.?\s/i;
const MALAY_TITLES = new Set(['che', 'wan', 'nik', 'tengku', 'tunku', 'engku', 'ungku', 'raja', 'syed', 'sharifah', 'megat', 'puteri', 'abang', 'awang', 'dayang']);
const MUHAMMAD = new Set(['muhammad', 'muhamad', 'muhammed', 'mohammad', 'mohamad', 'mohammed', 'mohamed', 'mohd', 'mohd.', 'muhd', 'muhd.', 'md', 'md.']);

export function firstNameOf(fullName: string): string {
  const name = fullName.replace(/\s*\(.*\)\s*$/, '').trim();
  const padded = ` ${name} `;
  const patronym = MALAY_PATRONYM.exec(padded);
  if (patronym) {
    const given = padded.slice(0, patronym.index).trim().split(/\s+/);
    let i = 0;
    while (i < given.length - 1 && MALAY_TITLES.has(given[i]!.toLowerCase())) i++;
    if (i < given.length - 1 && MUHAMMAD.has(given[i]!.toLowerCase())) i++;
    if (given[i]) return given[i]!;
  }
  return name.split(/\s+/)[0] ?? '';
}
