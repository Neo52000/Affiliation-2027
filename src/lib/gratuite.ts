import type { Outil } from './schemas.ts';

export const CRITERES_GRATUITS = [
  { cle: 'designation', nom: 'Désignation PA' },
  { cle: 'reception', nom: 'Réception électronique' },
  { cle: 'emission', nom: 'Émission électronique' },
  { cle: 'e_reporting', nom: 'E-reporting' },
] as const;
export type CritereGratuit = (typeof CRITERES_GRATUITS)[number]['cle'];
type Couverture = NonNullable<NonNullable<Outil['offre_gratuite']>['couverture_pa']>;
export type EtatGratuit = NonNullable<Couverture[CritereGratuit]>['etat'] | 'inconnu';
export const LIBELLES_GRATUITS: Readonly<Record<EtatGratuit, string>> = {
  inclus: 'Inclus',
  non_inclus: 'Non inclus',
  annonce: 'Annoncé',
  partiel: 'Partiel',
  inconnu: 'À confirmer',
};

/** Ne jamais déduire la conformité de la seule présence d'un abonnement gratuit
 * ou d'une immatriculation définitive. Les quatre preuves doivent être propres au plan.
 */
export function preuveGratuite(outil: Pick<Outil, 'offre_gratuite'>, cle: CritereGratuit) {
  return outil.offre_gratuite?.valeur ? (outil.offre_gratuite.couverture_pa?.[cle] ?? null) : null;
}
export function etatGratuit(
  outil: Pick<Outil, 'offre_gratuite'>,
  cle: CritereGratuit,
): EtatGratuit {
  return preuveGratuite(outil, cle)?.etat ?? 'inconnu';
}
export function couvertureGratuiteComplete(outil: Pick<Outil, 'offre_gratuite'>): boolean {
  return CRITERES_GRATUITS.every(({ cle }) => etatGratuit(outil, cle) === 'inclus');
}

/** Catalogue non exhaustif, aucune préférence commerciale ou classement. */
export function offresGratuites<T extends Pick<Outil, 'nom' | 'offre_gratuite'>>(
  outils: readonly T[],
) {
  return outils
    .filter((o) => o.offre_gratuite?.valeur === true)
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
}
