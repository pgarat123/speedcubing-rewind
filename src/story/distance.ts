/** Arête d'un 3x3 standard : 57 mm. */
export const CUBE_MM = 57;

/** Distance en 3x3 mis bout à bout (17 688 km : environ 310 millions de cubes). */
export function cubesEndToEnd(km: number): number {
  return Math.round((km * 1e6) / CUBE_MM);
}
