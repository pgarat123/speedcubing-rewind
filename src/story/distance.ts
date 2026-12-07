/**
 * Met une distance à l'échelle d'un repère parlant : marathon, Paris → Berlin,
 * traversée de l'Europe, de l'Atlantique, tour de la Terre, Terre → Lune.
 */

export type DistanceRef = 'moon' | 'earth' | 'atlantic' | 'europe' | 'berlin' | 'marathon';

const REFS: [DistanceRef, number][] = [
  ['moon', 384_400],
  ['earth', 40_075],
  ['atlantic', 5_840], // Paris → New York
  ['europe', 3_900], // Lisbonne → Moscou
  ['berlin', 880], // Paris → Berlin
  ['marathon', 42.195],
];

export interface DistanceScale {
  ref: DistanceRef;
  /** Combien de fois le repère (arrondi à 0,1 sous 10, à l'unité au-delà). */
  times: number;
}

/** Le plus grand repère que la distance dépasse, ou null sous un marathon. */
export function distanceScale(km: number): DistanceScale | null {
  const found = REFS.find(([, d]) => km >= d);
  if (!found) return null;
  const raw = km / found[1];
  const times = raw >= 10 ? Math.round(raw) : Math.round(raw * 10) / 10;
  return { ref: found[0], times };
}
