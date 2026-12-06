/// <reference lib="webworker" />
import { TimerParseError } from '../lib/timer/cstimer';
import { parseTimerExport } from '../lib/timer/import';
import { guessSession } from '../lib/timer/classify';
import { effectiveMs } from '../lib/timer/types';
import type { ParseRequest, ParseResponse, SessionSummary } from './protocol';

// Le parsing d'un gros export (plusieurs Mo) se fait hors du fil principal.
self.onmessage = (e: MessageEvent<ParseRequest>) => {
  const { text, year } = e.data;
  try {
    const data = parseTimerExport(text);
    const summaries: SessionSummary[] = data.sessions.map((s) => {
      const inYear = s.solves.filter((x) => new Date(x.timestamp).getFullYear() === year);
      const ok = inYear.map(effectiveMs).filter((t): t is number => t !== null);
      return {
        guess: guessSession({ ...s, solves: inYear }),
        name: s.name,
        yearSolves: inYear.length,
        yearMeanMs: ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : null,
      };
    });
    const res: ParseResponse = { ok: true, data, summaries };
    self.postMessage(res);
  } catch (err) {
    const code = err instanceof TimerParseError ? err.code : 'not_cstimer';
    const res: ParseResponse = { ok: false, code };
    self.postMessage(res);
  }
};
