import { describe, expect, it } from 'vitest';
import { parseCatalog } from '../src/lib/wca/catalog';
import { findStaffed, normalizeName } from '../src/lib/wca/staff';

const fields = ['id', 'name', 'city', 'country_iso2', 'start_date', 'end_date', 'lat', 'lon', 'event_ids', 'organizers', 'delegates', 'competitors', 'countries'];
const row = (id: string, start: string, organizers: string[], delegates: string[], competitors = 50) => [id, id, 'Lyon', 'FR', start, start, 45.7, 4.8, ['333'], organizers, delegates, competitors, 3];

describe('catalogue', () => {
  it("lit les colonnes par leur nom, et l'ancien format sans équipe", () => {
    const c = parseCatalog({ export_date: '', fields, rows: [row('A2026', '2026-03-01', ['Zoé Ruth'], [], 81)] }).get('A2026')!;
    expect(c.organizers).toEqual(['Zoé Ruth']);
    expect(c.competitors).toBe(81);
    const old = parseCatalog({ export_date: '', fields: fields.slice(0, 9), rows: [row('B2026', '2026-03-01', [], []).slice(0, 9)] }).get('B2026')!;
    expect(old.event_ids).toEqual(['333']);
    expect(old.organizers).toEqual([]);
    expect(old.competitors).toBe(0);
  });
});

describe('findStaffed', () => {
  const catalog = parseCatalog({
    export_date: '',
    fields,
    rows: [
      row('Orga2026', '2026-02-01', ['Kévin Ky', 'Pierre Garat'], ['Zoé Ruth']),
      row('Both2026', '2026-01-10', ['pierre garat'], ['Pierre  Garat']),
      row('Other2026', '2026-04-01', ['Zoé Ruth'], ['Kévin Ky']),
      row('Later2026', '2026-12-20', ['Pierre Garat'], []),
    ],
  });

  it('normalise accents, casse et nom local', () => {
    expect(normalizeName('Yiheng Wang (王艺衡)')).toBe('yiheng wang');
    expect(normalizeName('Étienne  Aubry')).toBe('etienne aubry');
  });

  it("trouve les compétitions déjà commencées, avec le rôle, dans l'ordre", () => {
    const s = findStaffed(catalog.values(), 'Pierre Garat', '2026-12-07');
    expect(s.map((x) => [x.competition.id, x.organizer, x.delegate])).toEqual([
      ['Both2026', true, true],
      ['Orga2026', true, false],
    ]);
    expect(findStaffed(catalog.values(), 'Personne Inconnue', '2026-12-07')).toEqual([]);
  });
});
