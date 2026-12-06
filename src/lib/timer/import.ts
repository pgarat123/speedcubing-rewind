import { parseCsTimer, TimerParseError } from './cstimer';
import { csvRows } from './csv';
import { isCubeDesk, isTwistyTimer, parseCubeDesk, parseGenericCsv, parseTwistyTimer } from './others';
import type { TimerExport } from './types';

/**
 * Point d'entrée de l'import : reconnaît le format du fichier
 * (csTimer, CubeDesk, Twisty Timer, CSV générique) et le convertit.
 */
export function parseTimerExport(text: string): TimerExport {
  const trimmed = text.trimStart().replace(/^﻿/, '');
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    let data: unknown;
    try {
      data = JSON.parse(trimmed);
    } catch {
      throw new TimerParseError('not_json', "Le fichier ressemble à du JSON mais n'est pas lisible.");
    }
    if (typeof data === 'object' && data !== null && Object.keys(data).some((k) => /^session\d+$/.test(k))) return parseCsTimer(trimmed);
    if (isCubeDesk(data)) return parseCubeDesk(data);
    throw new TimerParseError('unknown_format', 'Format JSON non reconnu.');
  }
  const rows = csvRows(trimmed);
  if (rows.length < 2) throw new TimerParseError('unknown_format', 'Format de fichier non reconnu.');
  if (isTwistyTimer(rows)) return parseTwistyTimer(rows);
  return parseGenericCsv(rows);
}
