/**
 * Pedagogical matrix for a seller established in France (TPE/PME).
 * The visitor supplies the already-established tax situation. Never derive
 * tax status from a legal form, a turnover threshold or absence of VAT.
 */
export const SOURCES_FLUX = {
  clients:
    'https://www.impots.gouv.fr/professionnel/questions/mes-clients-sont-la-fois-des-entreprises-et-des-particuliers-par-quel',
  transactions:
    'https://www.impots.gouv.fr/sites/default/files/media/1_metier/2_professionnel/EV/2_gestion/290_facturation_electronique/fiche-7_tpe_transmission-des-donnees-de-transaction.pdf',
  paiements:
    'https://www.impots.gouv.fr/sites/default/files/media/1_metier/2_professionnel/EV/2_gestion/290_facturation_electronique/fiche-8_tpe_transmission-des-donnees-de-paiement.pdf',
  faq: 'https://www.impots.gouv.fr/sites/default/files/media/1_metier/2_professionnel/EV/2_gestion/290_facturation_electronique/faq---fe_japprofondis-la-facturation-electronique.pdf',
  associations:
    'https://www.impots.gouv.fr/sites/default/files/media/1_metier/2_professionnel/EV/2_gestion/290_facturation_electronique/fiches_reforme/fiche-association.pdf',
  sci: 'https://www.impots.gouv.fr/sites/default/files/media/1_metier/2_professionnel/EV/2_gestion/290_facturation_electronique/fiches_reforme/fiche-sci.pdf',
  calendrier: 'https://www.impots.gouv.fr/professionnel/je-decouvre-la-facturation-electronique',
} as const;

export type AssujettissementFlux = 'assujetti' | 'non-assujetti' | 'inconnu';
export type NatureFlux = 'dans-champ' | 'exoneree-261' | 'inconnu';
export type ClientFlux = 'b2b-fr' | 'non-assujetti' | 'b2b-etranger' | 'autre';
export type PaiementFlux = 'attendu' | 'hors' | 'inconnu';

export interface SaisieFlux {
  assujettissement: AssujettissementFlux;
  nature: NatureFlux;
  client: ClientFlux;
  paiement: PaiementFlux;
}
export type EtatFlux = 'oui' | 'non' | 'confirmer';
export interface RepereFlux {
  etat: EtatFlux;
  motif: string;
  source: string;
}
export type CleFlux = 'reception' | 'emission' | 'transaction' | 'paiement';
export type ResultatFlux = Record<CleFlux, RepereFlux>;
export const LIBELLES_FLUX: Readonly<Record<CleFlux, string>> = {
  reception: 'Réception des factures fournisseurs',
  emission: 'Émission électronique de cette vente',
  transaction: 'E-reporting de transaction',
  paiement: 'E-reporting de paiement',
};
const r = (etat: EtatFlux, motif: string, source: string): RepereFlux => ({ etat, motif, source });
const tout = (v: RepereFlux): ResultatFlux => ({
  reception: v,
  emission: v,
  transaction: v,
  paiement: v,
});

export function analyserFlux(saisie: SaisieFlux): ResultatFlux {
  const { assujettissement, nature, client, paiement } = saisie;
  if (assujettissement === 'inconnu')
    return tout(
      r(
        'confirmer',
        'Faites d’abord confirmer si votre structure est assujettie à la TVA. L’absence de TVA facturée ne suffit pas.',
        SOURCES_FLUX.calendrier,
      ),
    );
  if (assujettissement === 'non-assujetti')
    return tout(
      r(
        'non',
        'Pour une structure réellement non assujettie, les obligations propres de la réforme ne s’appliquent pas. Votre fournisseur conserve ses propres obligations.',
        SOURCES_FLUX.faq,
      ),
    );
  const reception = r(
    'oui',
    'L’assujettissement, même en franchise ou pour des opérations exonérées, impose de pouvoir recevoir les factures électroniques de vos fournisseurs.',
    SOURCES_FLUX.calendrier,
  );
  if (nature === 'exoneree-261' && client !== 'autre') {
    const ex = r(
      'non',
      'Cette opération est déclarée exonérée et dispensée de facturation au titre des dispositions spécifiques des articles 261 à 261 E du CGI. L’obligation de réception reste distincte.',
      SOURCES_FLUX.associations,
    );
    return { reception, emission: ex, transaction: ex, paiement: ex };
  }
  if (nature === 'inconnu' || client === 'autre') {
    const inc = r(
      'confirmer',
      client === 'autre'
        ? 'Secteur public, territorialité ou cas particulier : ce simulateur ne tranche pas ce flux. Faites confirmer les règles applicables.'
        : 'Faites confirmer si l’opération est dans le champ ou bénéficie d’une exonération spécifique avant de choisir le flux.',
      SOURCES_FLUX.clients,
    );
    return { reception, emission: inc, transaction: inc, paiement: inc };
  }

  // The cross-border branch is deliberately conditional: some flows do not
  // belong to Article 290, e.g. particular VAT territoriality situations.
  const emission =
    client === 'b2b-fr'
      ? r(
          'oui',
          'Vente entre assujettis établis en France, dans le champ de la TVA française et relevant des règles françaises de facturation.',
          SOURCES_FLUX.clients,
        )
      : r(
          'non',
          'Cette vente à un client non assujetti ou établi hors de France ne relève pas du flux de facturation électronique B2B domestique.',
          SOURCES_FLUX.clients,
        );
  const transaction =
    client === 'b2b-fr'
      ? r(
          'non',
          'Les données de cette vente B2B domestique sont portées par la facture électronique ; ne transmettez pas la même vente une seconde fois comme B2C.',
          SOURCES_FLUX.clients,
        )
      : client === 'b2b-etranger'
        ? r(
            'confirmer',
            'Les ventes B2B internationales peuvent relever de la transmission de données de transaction. Confirmez la territorialité et le champ de l’article 290 du CGI.',
            SOURCES_FLUX.transactions,
          )
        : r(
            'oui',
            'Les ventes à des clients non assujettis relèvent du e-reporting de transaction : données agrégées à la journée selon les catégories et taux applicables.',
            SOURCES_FLUX.transactions,
          );
  const resultatPaiement =
    paiement === 'hors'
      ? r(
          'non',
          'Vous avez indiqué que l’opération ne relève pas des données de paiement, notamment en raison de l’autoliquidation, des débits ou d’une livraison sans acompte imposable à l’encaissement.',
          SOURCES_FLUX.paiements,
        )
      : paiement === 'attendu' && client !== 'b2b-etranger'
        ? r(
            'oui',
            'Vous avez indiqué que les encaissements de cette opération relèvent des données de paiement. Il s’agit d’une transmission distincte, même lorsqu’une facture électronique existe.',
            SOURCES_FLUX.paiements,
          )
        : r(
            'confirmer',
            'Vérifiez le régime d’exigibilité, la franchise en base, les acomptes, les débits et l’autoliquidation. Les données de paiement ne concernent pas tous les règlements.',
            SOURCES_FLUX.paiements,
          );
  return { reception, emission, transaction, paiement: resultatPaiement };
}
