/// <reference lib="webworker" />
import { guessSession } from '../lib/timer/classify';
import { TimerParseError } from '../lib/timer/cstimer';
import { parseTimerExports } from '../lib/timer/import';
import { effectiveMs } from '../lib/timer/types';
import type { ParseProgress, ParseRequest, ParseResponse, SessionSummary } from './protocol';

const progress = (p: ParseProgress) => self.postMessage({ progress: p });

// Le parsing de gros exports (plusieurs Mo, ou des dizaines de fichiers) se fait hors du fil principal.
self.onmessage = (e: MessageEvent<ParseRequest>) => {
  const { files, year } = e.data;
  try {
    const { data, ok, failed } = parseTimerExports(files, (done, total) => progress({ phase: 'parse', done, total }));
    const summaries: SessionSummary[] = data.sessions.map((s, i) => {
      progress({ phase: 'classify', done: i, total: data.sessions.length });
      const inYear = s.solves.filter((x) => new Date(x.timestamp).getFullYear() === year);
      const times = inYear.map(effectiveMs).filter((t): t is number => t !== null);
      return {
        guess: guessSession({ ...s, solves: inYear }),
        name: s.name,
        yearSolves: inYear.length,
        yearMeanMs: times.length ? times.reduce((a, b) => a + b, 0) / times.length : null,
        yearBestMs: times.length ? Math.min(...times) : null,
      };
    });
    const res: ParseResponse = { ok: true, data, summaries, files: ok, failed };
    self.postMessage(res);
  } catch (err) {
    const code = err instanceof TimerParseError ? err.code : 'unknown_format';
    const res: ParseResponse = { ok: false, code, failed: files.map((f) => ({ name: f.name, code })) };
    self.postMessage(res);
  }
};
