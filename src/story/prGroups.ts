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
