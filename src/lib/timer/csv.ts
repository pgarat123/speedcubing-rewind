/** Lecture CSV tolérante : séparateur deviné (; , ou tabulation), champs entre guillemets. */

export function detectDelimiter(firstLine: string): string {
  const counts = [';', ',', '\t'].map((d) => [d, splitCsvLine(firstLine, d).length] as const);
  return counts.sort((a, b) => b[1] - a[1])[0]![0];
}

export function splitCsvLine(line: string, delim: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i]!;
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cur += c;
    } else if (c === '"') quoted = true;
    else if (c === delim) {
      out.push(cur);
      cur = '';
    } else cur += c;
  }
  out.push(cur);
  return out.map((v) => v.trim());
}

/** Découpe en lignes en respectant les retours à la ligne entre guillemets. */
export function csvRows(text: string): string[][] {
  const clean = text.replace(/^﻿/, '');
  const lines: string[] = [];
  let cur = '';
  let quotes = 0;
  for (const raw of clean.split(/\r?\n/)) {
    cur = cur ? `${cur}\n${raw}` : raw;
    quotes += (raw.match(/"/g) ?? []).length;
    if (quotes % 2 === 0) {
      if (cur.trim()) lines.push(cur);
      cur = '';
      quotes = 0;
    }
  }
  if (cur.trim()) lines.push(cur);
  if (!lines.length) return [];
  const delim = detectDelimiter(lines[0]!);
  return lines.map((l) => splitCsvLine(l, delim));
}
