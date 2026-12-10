import type { Outil } from './schemas.ts';
import { coutDouzeMois, prixEntreeDouzeMois } from './tarifs.ts';

/** Lean, serializable shape for the interactive comparator. */
export function faitsComparateur(outil: Outil) {
  const prix = prixEntreeDouzeMois(outil.plans);
  const plan = prix
    ? outil.plans.find(
        (p) =>
          p.nom === prix.nom && coutDouzeMois(p)?.montant === prix.montant && p.base === prix.base,
      )
    : null;
  return {
    slug: outil.slug,
    nom: outil.nom,
    url_officielle: outil.url_officielle,
    est_plateforme_agreee: outil.est_plateforme_agreee,
    offre_gratuite: outil.offre_gratuite,
    fonctionnalites: outil.fonctionnalites,
    cible: outil.cible,
    points_faibles: outil.points_faibles,
    statut_test: outil.statut_test,
    date_maj: outil.date_maj,
    prix:
      prix && plan
        ? { ...prix, date: plan.date_releve, source: plan.url_source, engagement: plan.engagement }
        : null,
  };
}
export type FaitsComparateur = ReturnType<typeof faitsComparateur>;
export const CHOIX_DEFAUT = ['tiime', 'dougs', 'axonaut'] as const;
/** Parameters consist only of known catalogue slugs, 2–4 distinct choices.
 * Empty, malformed or insufficient URL selections use the validated default.
 */
export function selectionComparateur(
  slugs: readonly string[],
  connus: readonly string[],
): string[] {
  const allowed = new Set(connus);
  const filtrer = (choix: readonly string[]) =>
    [...new Set(choix.filter((s) => allowed.has(s)))].slice(0, 4);
  const resultat = filtrer(slugs);
  if (resultat.length >= 2) return resultat;
  return filtrer([...CHOIX_DEFAUT, ...connus]).slice(0, 3);
}

export function lienComparateur(slugs: readonly string[]): string {
  if (slugs.length === 0) return '/outils/comparateur';
  return '/outils/comparateur?' + new URLSearchParams({ outils: slugs.join(',') }).toString();
}
/** Link from a product: preserve that choice and complete the selection with known alternatives. */
export function lienDepuisFiche(slug: string, connus: readonly string[]): string {
  const choix = [...new Set([slug, ...CHOIX_DEFAUT, ...connus])]
    .filter((s) => connus.includes(s))
    .slice(0, 3);
  return lienComparateur(choix);
}
