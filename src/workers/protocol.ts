import type { SessionGuess } from '../lib/timer/classify';
import type { TimerParseErrorCode } from '../lib/timer/cstimer';
import type { MergedImport, NamedText } from '../lib/timer/import';
import type { TimerExport } from '../lib/timer/types';

export interface ParseRequest {
  files: NamedText[];
  year: number;
}

export interface SessionSummary {
  /** Devinette calculée sur les seuls solves de l'année. */
  guess: SessionGuess;
  name: string;
  yearSolves: number;
  yearMeanMs: number | null;
  /** Meilleur single de l'année (hors DNF), pour repérer une session mal rangée. */
  yearBestMs: number | null;
}

/** Avancement : lecture des fichiers, puis analyse des sessions. */
export interface ParseProgress {
  phase: 'read' | 'parse' | 'classify';
  done: number;
  total: number;
}

export type ParseResponse =
  | {
      ok: true;
      data: TimerExport;
      summaries: SessionSummary[];
      files: string[];
      failed: MergedImport['failed'];
      /** Solves de l'année présents dans plusieurs fichiers, comptés une seule fois. */
      duplicates: number;
    }
  | { ok: false; code: TimerParseErrorCode; failed: MergedImport['failed'] };

/** Lit et analyse un ou plusieurs exports dans un Web Worker. */
export function parseInWorker(files: NamedText[], year: number, onProgress?: (p: ParseProgress) => void): Promise<ParseResponse> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./parse.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<ParseResponse | { progress: ParseProgress }>) => {
      if ('progress' in e.data) {
        onProgress?.(e.data.progress);
        return;
      }
      resolve(e.data);
      worker.terminate();
    };
    worker.onerror = (e) => {
      reject(new Error(e.message));
      worker.terminate();
    };
    worker.postMessage({ files, year } satisfies ParseRequest);
  });
}
