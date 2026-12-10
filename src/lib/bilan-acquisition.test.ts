import { describe, it, expect } from 'vitest';
import { bilanAcquisitionCsv } from './bilan-acquisition';
import { syntheseParcours, type TotalMesure } from './mesure-client';
const t: TotalMesure[] = [
  {
    jour: '2026-12-10',
    type: 'clic_parcours',
    outil: 'aucun',
    emplacement: 'guide-caisse-flux',
    n: 3,
  },
  {
    jour: '2026-12-09',
    type: 'clic_parcours',
    outil: 'aucun',
    emplacement: 'guide-caisse-flux',
    n: 2,
  },
  { jour: '2026-12-10', type: 'flux_analyse', outil: 'aucun', emplacement: 'flux', n: 1 },
  { jour: '2026-12-10', type: 'clic_editeur', outil: 'abby', emplacement: 'comparateur', n: 4 },
];
describe('bilan des actions mesurées', () => {
  it('agrège uniquement les actions éditoriales connues', () => {
    expect(syntheseParcours(t).map((p) => [p.id, p.clics])).toEqual([['guide-caisse-flux', 5]]);
    expect(syntheseParcours([...t, { ...t[0]!, emplacement: 'inconnu' }])).toHaveLength(1);
  });
  it('exporte les totaux observés et refuse de les assimiler à des ventes', () => {
    const c = bilanAcquisitionCsv(t, '2026-12-10');
    expect(c).toContain('"Global";"Site";"Analyses de flux lancées";"1"');
    expect(c).toContain('"Action éditoriale";"Guide caisse";"Simuler mes flux";"5"');
    expect(c).toContain('"Logiciel";"abby";"Clic éditeur";"4"');
    expect(c).toContain('pas des sessions, visiteurs uniques, inscriptions ni ventes');
  });
  it('un relevé vide ne simule aucun événement', () => {
    expect(bilanAcquisitionCsv([], '2026-12-10')).toContain('"Clics vers les éditeurs";"0"');
  });
});
