import type { WcaCompetition } from './types';

/**
 * Compétitions où l'on était dans l'équipe (organisateur ou délégué).
 * L'export WCA ne donne que des noms : on compare des noms normalisés
 * (sans accents, sans le nom local entre parenthèses).
 */

export interface StaffedCompetition {
  competition: WcaCompetition;
  organizer: boolean;
  delegate: boolean;
}

export function normalizeName(name: string): string {
  return name
    .replace(/\([^)]*\)/g, ' ')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** Compétitions de l'année déjà commencées à `today` où `personName` était dans l'équipe. */
export function findStaffed(catalog: Iterable<WcaCompetition>, personName: string, today: string): StaffedCompetition[] {
  const me = normalizeName(personName);
  if (!me) return [];
  const has = (list: string[] | undefined) => Boolean(list?.some((n) => normalizeName(n) === me));
  const out: StaffedCompetition[] = [];
  for (const c of catalog) {
    if (c.start_date > today) continue;
    const organizer = has(c.organizers);
    const delegate = has(c.delegates);
    if (organizer || delegate) out.push({ competition: c, organizer, delegate });
  }
  return out.sort((a, b) => a.competition.start_date.localeCompare(b.competition.start_date));
}
