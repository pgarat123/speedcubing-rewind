import type { SessionGuess } from '../lib/timer/classify';
import type { TimerParseErrorCode } from '../lib/timer/cstimer';
import type { TimerExport } from '../lib/timer/types';

export interface ParseRequest {
  text: string;
  year: number;
}

export interface SessionSummary {
  /** Devinette calculée sur les seuls solves de l'année. */
  guess: SessionGuess;
  name: string;
  yearSolves: number;
  yearMeanMs: number | null;
}

export type ParseResponse =
  | { ok: true; data: TimerExport; summaries: SessionSummary[] }
  | { ok: false; code: TimerParseErrorCode };

/** Lit et analyse un export dans un Web Worker. */
export function parseInWorker(text: string, year: number): Promise<ParseResponse> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./parse.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<ParseResponse>) => {
      resolve(e.data);
      worker.terminate();
    };
    worker.onerror = (e) => {
      reject(new Error(e.message));
      worker.terminate();
    };
    worker.postMessage({ text, year } satisfies ParseRequest);
  });
}
