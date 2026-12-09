/// <reference lib="webworker" />
import { guessSession } from '../lib/timer/classify';
import { TimerParseError } from '../lib/timer/cstimer';
import { liveSummary } from '../lib/timer/exclude';
import { parseTimerExports } from '../lib/timer/import';
import type { ParseProgress, ParseRequest, ParseResponse, SessionSummary } from './protocol';

const progress = (p: ParseProgress) => self.postMessage({ progress: p });

// Le parsing de gros exports (plusieurs Mo, ou des dizaines de fichiers) se fait hors du fil principal.
self.onmessage = (e: MessageEvent<ParseRequest>) => {
  const { files, year } = e.data;
  try {
    const { data, ok, failed, duplicates } = parseTimerExports(files, (done, total) => progress({ phase: 'parse', done, total }));
    const summaries: SessionSummary[] = data.sessions.map((s, i) => {
      progress({ phase: 'classify', done: i, total: data.sessions.length });
      const inYear = s.solves.filter((x) => new Date(x.timestamp).getFullYear() === year);
      // Même calcul qu'à l'écran Sessions, sans limite de taille (pas de Math.min(...)).
      const live = liveSummary(s, year);
      return { guess: guessSession({ ...s, solves: inYear }), name: s.name, yearSolves: live.solves, yearMeanMs: live.meanMs, yearBestMs: live.bestMs };
    });
    const res: ParseResponse = { ok: true, data, summaries, files: ok, failed, duplicates: duplicates[year] ?? 0 };
    self.postMessage(res);
  } catch (err) {
    const code = err instanceof TimerParseError ? err.code : 'unknown_format';
    const res: ParseResponse = { ok: false, code, failed: files.map((f) => ({ name: f.name, code })) };
    self.postMessage(res);
  }
};
