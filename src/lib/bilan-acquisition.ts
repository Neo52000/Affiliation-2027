import { celluleCsv } from './donnees-publiques.ts';
import { syntheseParOutil, syntheseParcours, type TotalMesure } from './mesure-client.ts';
const mesures = [
  ['quiz_commence', 'Quiz commencés'],
  ['quiz_termine', 'Quiz terminés'],
  ['coach_commence', 'Diagnostics Coach commencés'],
  ['coach_termine', 'Diagnostics Coach terminés'],
  ['comparaison_lancee', 'Comparaisons lancées'],
  ['flux_analyse', 'Analyses de flux lancées'],
  ['kit_telecharge', 'Plans téléchargés'],
  ['clic_editeur', 'Clics vers les éditeurs'],
  ['clic_parcours', 'Clics sur les actions éditoriales'],
] as const;
/** The caller guarantees that the API actually returned a 30-day result.
 * An empty result is zero recorded events, not proof of no traffic. */
export function bilanAcquisitionCsv(totaux: readonly TotalMesure[], dateExport: string): string {
  const fenetre = '30 jours demandés à l’API (date d’export : ' + dateExport + ', jours UTC)';
  const note = 'Événements agrégés, pas des sessions, visiteurs uniques, inscriptions ni ventes.';
  const lignes: (string | number)[][] = [
    ['categorie', 'origine_ou_logiciel', 'action', 'evenements', 'fenetre', 'interpretation'],
    ...mesures.map(([type, libelle]) => [
      'Global',
      'Site',
      libelle,
      totaux.filter((t) => t.type === type).reduce((n, t) => n + t.n, 0),
      fenetre,
      note,
    ]),
    ...syntheseParcours(totaux).map((t) => [
      'Action éditoriale',
      t.origine,
      t.action,
      t.clics,
      fenetre,
      note,
    ]),
    ...syntheseParOutil(totaux).flatMap((t) => [
      ['Logiciel', t.outil, 'Quiz terminé', t.quiz, fenetre, note],
      ['Logiciel', t.outil, 'Clic éditeur', t.clics, fenetre, note],
    ]),
  ];
  return '\ufeff' + lignes.map((l) => l.map(celluleCsv).join(';')).join('\r\n') + '\r\n';
}
