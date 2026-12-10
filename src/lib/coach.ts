export type EtatMigration = Record<
  'plateforme' | 'reception' | 'donnees' | 'emission' | 'reporting' | 'archive',
  boolean
>;
export const ETAPES_MIGRATION: { cle: keyof EtatMigration; titre: string; conseil: string }[] = [
  {
    cle: 'plateforme',
    titre: 'Choisir et désigner une plateforme agréée',
    conseil: 'Vérifier immatriculation, offre, mandat, résiliation et raccordement.',
  },
  {
    cle: 'reception',
    titre: 'Vérifier la réception',
    conseil: 'Confirmer l’adresse dans l’annuaire et tester un flux entrant.',
  },
  {
    cle: 'donnees',
    titre: 'Préparer les données clients et fournisseurs',
    conseil:
      'Contrôler les SIREN, coordonnées, règles de TVA et mentions sans envoyer ces données au site.',
  },
  {
    cle: 'emission',
    titre: 'Tester l’émission et les statuts',
    conseil:
      'Tester dans l’environnement prévu par l’éditeur : formats, avoirs et acomptes applicables, rejets.',
  },
  {
    cle: 'reporting',
    titre: 'Valider les flux hors facturation B2B française',
    conseil:
      'Faire confirmer avec le cabinet les opérations relevant de l’e-reporting et les situations exonérées.',
  },
  {
    cle: 'archive',
    titre: 'Organiser l’archivage et la réversibilité',
    conseil: 'Prévoir exports, sauvegardes, droits d’accès, pannes et changement de PA.',
  },
];
export const planMigration = (etat: EtatMigration) =>
  ETAPES_MIGRATION.map((e) => ({ ...e, termine: etat[e.cle] }));
export function budgetMigration(
  mensuel: number,
  licences: number,
  fixe: number,
  variableAnnuel: number,
): number | null {
  if (
    ![mensuel, licences, fixe, variableAnnuel].every((n) => Number.isFinite(n) && n >= 0) ||
    !Number.isInteger(licences) ||
    licences < 1 ||
    licences > 500
  )
    return null;
  const total = mensuel * licences * 12 + fixe + variableAnnuel;
  return Number.isFinite(total) ? Math.round(total * 100) / 100 : null;
}
