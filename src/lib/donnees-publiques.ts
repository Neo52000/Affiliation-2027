import type { Outil } from './schemas.ts';
import { CRITERES_GRATUITS, preuveGratuite } from './gratuite.ts';
import { faitsComparateur } from './comparateur.ts';

/** Curated public evidence only: no affiliation, cookies, metrics, admin or
 * guessed values. The JSON and CSV are generated from the same catalogue. */
export function donneesPubliques(
  outils: readonly Outil[],
  registre: { date_registre: string; source_officielle: string },
  origine: string,
) {
  const lignes = [...outils]
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
    .map((o) => {
      const c = o.offre_gratuite?.couverture_pa;
      const p = faitsComparateur(o).prix;
      return {
        slug: o.slug,
        nom: o.nom,
        fiche: origine + '/logiciels/' + o.slug,
        url_editeur: o.url_officielle,
        immatriculation_definitive: o.est_plateforme_agreee.valeur,
        date_immatriculation: o.est_plateforme_agreee.date_immatriculation,
        source_immatriculation: o.est_plateforme_agreee.source,
        offre_gratuite: o.offre_gratuite?.valeur ?? null,
        nom_offre: c?.offre ?? null,
        limites: o.offre_gratuite?.limites ?? null,
        date_releve_offre: c?.date_releve ?? null,
        preuves: Object.fromEntries(
          CRITERES_GRATUITS.map(({ cle }) => {
            const preuve = preuveGratuite(o, cle);
            return [
              cle,
              o.offre_gratuite?.valeur === true
                ? {
                    etat: preuve?.etat ?? 'inconnu',
                    source: preuve?.source ?? null,
                    precision: preuve?.precision ?? null,
                  }
                : null,
            ];
          }),
        ),
        abonnement_releve: p
          ? {
              offre: p.nom,
              montant_12_mois: p.montant,
              base: p.base,
              date: p.date,
              source: p.source,
              engagement: p.engagement,
            }
          : null,
        date_fiche: o.date_maj,
        statut_test: o.statut_test,
      };
    });
  return {
    version: 1,
    titre: 'Périmètre des offres de facturation électronique documentées',
    perimetre:
      'Échantillon éditorial, non exhaustif, non représentatif du marché. Aucune note sans test réel ; aucune fonction gratuite déduite du seul agrément.',
    interpretation:
      'null = donnée non vérifiée ou non applicable ; inclus = déclaré pour la formule, dans ses limites ; annonce = disponibilité prévue ; partiel = couverture partielle ; non_inclus = exclusion étayée ; inconnu = preuve insuffisante.',
    cout: 'L’abonnement relevé sur 12 mois n’est pas nécessairement le plan couvrant les besoins, ni le coût global. Respecter la base HT/TTC et la date.',
    date_catalogue:
      lignes
        .map((o) => o.date_fiche)
        .sort()
        .at(-1) ?? null,
    registre,
    source: origine + '/ressources',
    logiciels: lignes,
  };
}
export type DonneesPubliques = ReturnType<typeof donneesPubliques>;

/** spreadsheet formula injection defence, then RFC-style escaping with ;
 * BOM enables Excel/LibreOffice to recognise UTF-8 French text. */
export function celluleCsv(v: unknown): string {
  if (v === null || v === undefined) return '""';
  const brut = String(v);
  const sur = /^[\s]*[=+\-@]/.test(brut) || /^[\t\r\n]/.test(brut) ? "'" + brut : brut;
  return '"' + sur.replaceAll('"', '""') + '"';
}
export function csvOffres(d: DonneesPubliques): string {
  const entetes = [
    'slug',
    'nom',
    'fiche',
    'url_editeur',
    'immatriculation_definitive',
    'date_immatriculation',
    'source_immatriculation',
    'offre_gratuite',
    'nom_offre',
    'limites',
    'date_releve_offre',
    ...CRITERES_GRATUITS.flatMap(({ cle }) => [cle + '_etat', cle + '_source', cle + '_precision']),
    'abonnement_offre',
    'abonnement_montant_12_mois',
    'abonnement_base',
    'abonnement_date',
    'abonnement_source',
    'abonnement_engagement',
    'date_fiche',
    'statut_test',
    'date_registre',
    'source_registre',
  ];
  const lignes = d.logiciels.map((o) => [
    o.slug,
    o.nom,
    o.fiche,
    o.url_editeur,
    o.immatriculation_definitive,
    o.date_immatriculation,
    o.source_immatriculation,
    o.offre_gratuite,
    o.nom_offre,
    o.limites,
    o.date_releve_offre,
    ...CRITERES_GRATUITS.flatMap(({ cle }) => [
      o.preuves[cle]?.etat,
      o.preuves[cle]?.source,
      o.preuves[cle]?.precision,
    ]),
    o.abonnement_releve?.offre,
    o.abonnement_releve?.montant_12_mois,
    o.abonnement_releve?.base,
    o.abonnement_releve?.date,
    o.abonnement_releve?.source,
    o.abonnement_releve?.engagement,
    o.date_fiche,
    o.statut_test,
    d.registre.date_registre,
    d.registre.source_officielle,
  ]);
  return (
    '\ufeff' + [entetes, ...lignes].map((l) => l.map(celluleCsv).join(';')).join('\r\n') + '\r\n'
  );
}
