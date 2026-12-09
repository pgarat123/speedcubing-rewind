import { parseCsTimer, TimerParseError } from './cstimer';
import { csvRows } from './csv';
import { solveKey } from './exclude';
import { isCubeDesk, isTwistyTimer, parseCubeDesk, parseGenericCsv, parseTwistyTimer } from './others';
import type { Solve, TimerExport } from './types';

/**
 * Point d'entrée de l'import : reconnaît le format du fichier
 * (csTimer, CubeDesk, Twisty Timer, CSV générique) et le convertit.
 */
export function parseTimerExport(text: string, fileName?: string): TimerExport {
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
  const rows = csvRows(repairCubeTime(trimmed));
  if (rows.length < 2) throw new TimerParseError('unknown_format', 'Format de fichier non reconnu.');
  if (isTwistyTimer(rows)) return parseTwistyTimer(rows);
  return parseGenericCsv(rows, fileName);
}

const CUBETIME_HEADER = /^time,comment,scramble,date\r?\n/i;
const ENDS_WITH_DATE = /,\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?: [+-]\d{4})?\s*$/;

/**
 * CubeTime écrit les scrambles sur plusieurs lignes (Megaminx) sans guillemets,
 * ce qui casse le CSV : on recolle les lignes jusqu'à celle qui finit par la date.
 */
export function repairCubeTime(text: string): string {
  if (!CUBETIME_HEADER.test(text)) return text;
  const [header, ...lines] = text.split(/\r?\n/);
  const out = [header];
  let cur = '';
  for (const line of lines) {
    cur = cur ? `${cur} ${line.trim()}` : line;
    if (ENDS_WITH_DATE.test(cur)) {
      out.push(cur);
      cur = '';
    }
  }
  if (cur.trim()) out.push(cur);
  return out.join('\n');
}

export interface NamedText {
  name: string;
  text: string;
}

export interface MergedImport {
  data: TimerExport;
  /** Fichiers lus, et ceux refusés avec la raison. */
  ok: string[];
  failed: { name: string; code: TimerParseError['code'] }[];
  /** Solves déjà présents dans un fichier précédent, comptés une seule fois (par année). */
  duplicates: Record<number, number>;
}

/**
 * Lit plusieurs exports (un fichier par session chez CubeTime, ou csTimer +
 * Twisty Timer...) et fusionne leurs sessions. Les ids de session sont
 * préfixés par le nom du fichier pour rester stables d'un import à l'autre.
 *
 * Le même timer exporté deux fois (cstimer_20261207.txt puis
 * cstimer_20261220.txt) ne compte pas double : un solve déjà vu dans un
 * fichier précédent (même horodatage, même temps) est ignoré, et une session
 * qui recoupe une session déjà lue lui apporte seulement ses nouveaux solves.
 * Les doublons à l'intérieur d'un même fichier, eux, sont laissés tels quels.
 */
export function parseTimerExports(files: readonly NamedText[], onFile?: (done: number, total: number) => void): MergedImport {
  const sessions: TimerExport['sessions'] = [];
  const ok: string[] = [];
  const failed: MergedImport['failed'] = [];
  const duplicates: MergedImport['duplicates'] = {};
  let source: TimerExport['source'] | null = null;
  // Solves des fichiers déjà lus : clé → index de leur session dans `sessions`.
  const seen = new Map<string, number>();
  for (const f of files) {
    try {
      const data = parseTimerExport(f.text, f.name);
      source ??= data.source;
      const added = new Map<string, number>();
      const names = new Set(sessions.map((s) => s.name));
      for (const s of data.sessions) {
        const fresh: Solve[] = [];
        // Sessions déjà lues qui contiennent certains de ces solves, avec le nombre de solves en commun.
        const overlap = new Map<number, number>();
        for (const x of s.solves) {
          const at = seen.get(solveKey(x));
          if (at === undefined) {
            fresh.push(x);
            continue;
          }
          overlap.set(at, (overlap.get(at) ?? 0) + 1);
          const y = new Date(x.timestamp).getFullYear();
          duplicates[y] = (duplicates[y] ?? 0) + 1;
        }
        let target: number | undefined;
        for (const [at, n] of overlap) if (target === undefined || n > overlap.get(target)!) target = at;
        if (target !== undefined) {
          // La même session, exportée une autre fois : on lui ajoute ses nouveaux solves.
          if (fresh.length) {
            const into = sessions[target]!;
            into.solves = [...into.solves, ...fresh].sort((a, b) => a.timestamp - b.timestamp);
            for (const x of fresh) added.set(solveKey(x), target);
          }
          continue;
        }
        // Session vide déjà lue sous ce nom (même export) : rien à ajouter.
        if (!s.solves.length && names.has(s.name)) continue;
        const index = sessions.length;
        sessions.push({ ...s, id: `${f.name}#${s.id}`, rank: index + 1 });
        for (const x of fresh) added.set(solveKey(x), index);
      }
      for (const [key, index] of added) seen.set(key, index);
      ok.push(f.name);
    } catch (e) {
      failed.push({ name: f.name, code: e instanceof TimerParseError ? e.code : 'unknown_format' });
    }
    onFile?.(ok.length + failed.length, files.length);
  }
  if (!ok.length) throw new TimerParseError(failed[0]?.code ?? 'empty', 'Aucun fichier lisible.');
  return { data: { source: source!, sessions }, ok, failed, duplicates };
}
