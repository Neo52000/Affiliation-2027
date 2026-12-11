import { describe, it, expect } from 'vitest';
import { outilSchema } from './schemas';
import { donneesPubliques, csvOffres, celluleCsv } from './donnees-publiques';
const outils = Object.values(
  import.meta.glob('../content/outils/*.json', { eager: true, import: 'default' }),
).map((o) => outilSchema.parse(o));
const data = donneesPubliques(
  outils,
  {
    date_registre: '2026-12-10',
    source_officielle: 'https://www.impots.gouv.fr/je-consulte-la-liste-des-plateformes-agreees',
  },
  'https://affiliation2027.netlify.app',
);
describe('données éditoriales publiques', () => {
  it('extrait les fiches sans données privées ou affiliations', () => {
    expect(data.logiciels.length).toBe(outils.length);
    expect(data.logiciels.map((o) => o.slug).sort()).toEqual(outils.map((o) => o.slug).sort());
    expect(JSON.stringify(data)).not.toMatch(
      /github_pat_|api\/autopilot|token|liens_affilies|commission/i,
    );
  });
  it('conserve les états inconnus, exclus et conditionnels', () => {
    const d = data.logiciels.find((o) => o.slug === 'b2brouter')!;
    expect(d.preuves.designation?.etat).toBe('non_inclus');
    expect(d.preuves.designation?.source).toMatch(/^https:/);
    const p = data.logiciels.find((o) => o.slug === 'pennylane')!;
    expect(p.offre_gratuite).toBeNull();
    expect(p.preuves.designation).toBeNull();
    const x = data.logiciels.find((o) => o.slug === 'axonaut')!;
    expect(x.offre_gratuite).toBe(false);
    expect(x.abonnement_releve?.montant_12_mois).toBeGreaterThan(0);
    const y = data.logiciels.find((o) => o.slug === 'dougs')!;
    expect(y.offre_gratuite).toBe(true);
    expect(y.abonnement_releve).toBeNull();
  });
  it('met les preuves, sources et valeurs dans les deux formats', () => {
    const csv = csvOffres(data);
    expect(csv.startsWith('\ufeff')).toBe(true);
    expect(csv.split('\r\n').length).toBe(data.logiciels.length + 2);
    expect(csv).toContain('"designation_source"');
    expect(csv).toContain('"date_releve_offre"');
    expect(csv).toContain('"non_inclus"');
    expect(csv).toContain('"dext"');
    expect(csv).toContain('"2026-12-10"');
  });
  it('protège les tableurs contre les formules et conserve les guillemets', () => {
    expect(celluleCsv('=1+1')).toBe('"\'=1+1"');
    expect(celluleCsv(' @SUM(A1)')).toBe('"\' @SUM(A1)"');
    expect(celluleCsv('un "libellé"')).toBe('"un ""libellé"""');
    expect(celluleCsv(null)).toBe('""');
    expect(celluleCsv(0)).toBe('"0"');
  });
});
