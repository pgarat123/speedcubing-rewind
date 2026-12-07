import type { PrBroken, RecordKind } from '../lib/wca/season';

/** Progression d'un PR dans l'année : valeur de départ, puis chaque amélioration. */
export interface PrChain {
  kind: RecordKind;
  /** PR avant l'année, null si c'est le premier résultat dans l'épreuve. */
  start: number | null;
  /** Valeurs successives, dans l'ordre chronologique ; la dernière est le PR actuel. */
  steps: number[];
}

export interface PrGroup {
  event: string;
  /** Nombre de PR battus dans l'épreuve (toutes progressions confondues). */
  count: number;
  chains: PrChain[];
}

/**
 * Regroupe les PR de l'année par épreuve (single puis moyenne).
 * Ordre : l'épreuve principale, puis les épreuves avec le plus de PR.
 */
export function groupPrs(prs: readonly PrBroken[], mainEvent?: string): PrGroup[] {
  const map = new Map<string, PrGroup>();
  for (const p of prs) {
    let g = map.get(p.event);
    if (!g) {
      g = { event: p.event, count: 0, chains: [] };
      map.set(p.event, g);
    }
    g.count++;
    let c = g.chains.find((x) => x.kind === p.kind);
    if (!c) {
      c = { kind: p.kind, start: p.previous, steps: [] };
      g.chains.push(c);
    }
    c.steps.push(p.value);
  }
  const groups = [...map.values()];
  for (const g of groups) g.chains.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'single' ? -1 : 1));
  const firstSeen = [...map.keys()];
  return groups.sort(
    (a, b) => Number(b.event === mainEvent) - Number(a.event === mainEvent) || b.count - a.count || firstSeen.indexOf(a.event) - firstSeen.indexOf(b.event),
  );
}

/**
 * Commentaire sous les PR battus, par ordre de préférence :
 * 1. l'épreuve principale, si elle a des PR (moyenne d'abord) ;
 * 2. l'épreuve où l'on a le plus progressé au classement mondial ;
 * 3. l'épreuve où l'on a battu le plus de PR.
 */
export type PrComment =
  | { key: 'main'; event: string; kind: RecordKind; from: number; to: number }
  | { key: 'mainFirst'; event: string }
  | { key: 'progress'; event: string; kind: RecordKind; from: number; to: number }
  | { key: 'most'; event: string; count: number };

/** Progression mondiale minimale pour en parler : un tiers des gens devant dépassés. */
export const MIN_COMMENT_GAIN = 0.3;

export function prComment(
  groups: readonly PrGroup[],
  mainEvent: string | undefined,
  jumps: readonly { pr: { event: string; kind: RecordKind }; from: number | null; to: number; gain: number }[],
): PrComment | null {
  const main = groups.find((g) => g.event === mainEvent);
  if (main) {
    const chain = main.chains.find((c) => c.kind === 'average') ?? main.chains[0]!;
    const from = chain.start ?? (chain.steps.length > 1 ? chain.steps[0]! : null);
    const to = chain.steps[chain.steps.length - 1]!;
    return from === null ? { key: 'mainFirst', event: main.event } : { key: 'main', event: main.event, kind: chain.kind, from, to };
  }
  const best = [...jumps].filter((j) => j.from !== null && j.gain >= MIN_COMMENT_GAIN).sort((a, b) => b.gain - a.gain)[0];
  if (best) return { key: 'progress', event: best.pr.event, kind: best.pr.kind, from: best.from!, to: best.to };
  const most = [...groups].sort((a, b) => b.count - a.count)[0];
  if (most && most.count >= 2 && groups.filter((g) => g.count === most.count).length === 1) return { key: 'most', event: most.event, count: most.count };
  return null;
}
