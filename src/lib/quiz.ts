/**
 * Logique pure du quiz de recommandation (section 7 de la spécification).
 * Entrées : métier, statut, volume de factures, besoin de compte pro,
 * présence d'un expert-comptable, fonctions indispensables (facultatives).
 * La commission n'est JAMAIS une entrée.
 *
 * Règles (cahier des charges, section 6) :
 * 1. Les incompatibilités connues sont écartées avant le classement : une
 *    fonction indispensable vérifiée absente (false) exclut l'outil.
 * 2. Le score ne compte que des faits vérifiés (true) ; une donnée inconnue
 *    (null) sur une exigence indispensable devient une piste « à confirmer », non une recommandation.
 * 3. Des ex æquo en tête ne sont pas départagés : le résultat les présente
 *    ensemble, avec les vérifications utiles.
 */

/** Fonctions qu'un visiteur peut déclarer indispensables. */
export type FonctionCle = 'devis' | 'acomptes' | 'app_mobile' | 'export_comptable';

export const LIBELLES_FONCTIONS: Record<FonctionCle, string> = {
  devis: 'les devis',
  acomptes: 'les factures d’acompte',
  app_mobile: 'une application mobile',
  export_comptable: 'l’export comptable',
};

export interface OutilFacts {
  slug: string;
  nom: string;
  /** Statut de plateforme agréée tel que publié sur la fiche (null = non confirmé). */
  plateformeAgreee: boolean | null;
  /** Faits vérifiés des fiches outil (null = non vérifié, ne compte pas) */
  comptePro: boolean | null;
  offreComptePro?: string;
  compta: boolean | null;
  lienExpertComptable: boolean | null;
  /** Fonctions déclarables indispensables ; absente = inconnue. */
  fonctions?: Partial<Record<FonctionCle, boolean | null>>;
  /** Cible revendiquée par l'éditeur, telle qu'affichée (comparaisons insensibles à la casse) */
  cibles: string[];
  conditionAcces?: string;
  fonctionsPA?: { emission: boolean | null; reception: boolean | null; eReporting: boolean | null };
}

export interface QuizReponses {
  /** slug du métier si l'autocomplétion a reconnu la saisie, sinon null */
  metierSlug: string | null;
  statut: 'micro' | 'ei' | 'societe';
  facturesParMois: 'moins-10' | '10-50' | 'plus-50';
  besoinComptePro: boolean;
  expertComptable: boolean;
  indispensables?: FonctionCle[];
}

export interface Recommandation {
  slug: string;
  nom: string;
  justification: string;
  recommandeParMetier: boolean;
  /** Critères vérifiés qui ont compté dans le score. */
  raisons: string[];
  /** Besoins exprimés dont la donnée n'est pas encore vérifiée pour cet outil. */
  aConfirmer: string[];
  /**
   * Besoins exprimés que la fiche dit absents (donnée vérifiée à false) : affichés
   * sans exclure l'outil ni changer son score, seuls les indispensables excluent.
   */
  manques: string[];
}

export interface Exclusion {
  slug: string;
  nom: string;
  motif: string;
}

/**
 * Logiciel auquel la mesure attribue un quiz terminé : le recommandé, sinon
 * « aucun » (égalité en tête ou aucun logiciel compatible). Une égalité ne
 * désigne jamais de gagnant, pas même dans les statistiques.
 */
export function outilRetenu(r: Pick<QuizResultat, 'recommande' | 'exAequo'>): string {
  return r.recommande && r.exAequo.length < 2 ? r.recommande.slug : 'aucun';
}

export interface QuizResultat {
  /** Premier du classement ; null si aucun outil n'est compatible. */
  recommande: Recommandation | null;
  /** Jusqu'à deux alternatives, dans l'ordre du classement. */
  alternatives: Recommandation[];
  /** Outils à égalité en tête (2 ou plus) : aucun n'est mis en avant. Vide sinon. */
  exAequo: Recommandation[];
  /** Pistes dont une fonction indispensable ou l'accès reste à confirmer. */
  aEtudier: Recommandation[];
  /** Outils écartés selon les données disponibles. */
  exclus: Exclusion[];
}

/** Normalise une saisie de métier : casse, accents, espaces et tirets. */
export function normaliserMetier(saisie: string): string {
  return saisie
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[’']/g, ' ')
    .replace(/[-\s]+/g, ' ')
    .trim();
}

/** Slug du métier correspondant à la saisie (tolérant aux accents et à la casse), sinon null. */
export function trouverMetier(
  saisie: string,
  metiers: { nom: string; slug: string }[],
): string | null {
  const cle = normaliserMetier(saisie);
  if (!cle) return null;
  return metiers.find((m) => normaliserMetier(m.nom) === cle)?.slug ?? null;
}

function justifier(o: OutilFacts, r: QuizReponses, parMetier: boolean): string {
  const atouts: string[] = [];
  if (r.besoinComptePro && o.comptePro === true) {
    const offre = o.offreComptePro;
    atouts.push(
      offre && offre !== 'gratuite'
        ? `propose un compte professionnel à partir de l’offre ${offre}`
        : 'propose aussi un compte professionnel',
    );
  }
  if (r.expertComptable && o.lienExpertComptable === true)
    atouts.push('est pensé pour travailler avec votre expert-comptable');
  else if (o.compta === true) atouts.push('intègre la comptabilité');
  const statut =
    o.plateformeAgreee === true
      ? `${o.nom} est une plateforme agréée`
      : `${o.nom} (statut de plateforme agréée à confirmer)`;
  const couvertureConfirmee =
    o.fonctionsPA && Object.values(o.fonctionsPA).every((v) => v === true);
  const p1 =
    atouts.length > 0
      ? `${statut} qui ${atouts.slice(0, 2).join(' et ')}.`
      : couvertureConfirmee
        ? `${statut} : émission, réception et e-reporting documentés.`
        : `${statut} : périmètre des flux à confirmer.`;
  const p2 = parMetier
    ? `C'est aussi l'un des logiciels recommandés sur la fiche de votre métier.`
    : `L'éditeur cible notamment : ${o.cibles.join(', ')}.`;
  return `${p1} ${p2}`;
}

/**
 * Score fondé uniquement sur des faits vérifiés (statut PA, périmètre, cible)
 * et sur les recommandations métier déjà publiées. Jamais sur les commissions.
 */
export function recommander(
  reponses: QuizReponses,
  outils: OutilFacts[],
  recosParMetier: Record<string, string[]>,
): QuizResultat {
  const recosMetier = reponses.metierSlug ? (recosParMetier[reponses.metierSlug] ?? []) : [];
  const indispensables = reponses.indispensables ?? [];

  const exclus: Exclusion[] = [];
  const compatibles = outils.filter((o) => {
    const absente = indispensables.find((f) => o.fonctions?.[f] === false);
    const motif =
      o.plateformeAgreee !== true
        ? 'ne dispose pas d’une immatriculation définitive confirmée dans nos données'
        : reponses.besoinComptePro && o.comptePro === false
          ? 'ne propose pas de compte professionnel intégré (donnée vérifiée)'
          : o.fonctionsPA && Object.values(o.fonctionsPA).includes(false)
            ? 'ne couvre pas le périmètre électronique déclaré'
            : absente
              ? `ne propose pas ${LIBELLES_FONCTIONS[absente]} (donnée vérifiée)`
              : null;
    if (motif) exclus.push({ slug: o.slug, nom: o.nom, motif });
    return !motif;
  });

  const scores = compatibles.map((o) => {
    let score = 0;
    const raisons: string[] = [];
    const aConfirmer: string[] = [];
    const manques: string[] = [];
    const requisAConfirmer: string[] = [];
    if (o.conditionAcces) requisAConfirmer.push(o.conditionAcces);
    if (o.fonctionsPA && Object.values(o.fonctionsPA).some((v) => v !== true))
      requisAConfirmer.push('périmètre émission, réception et transmission des données');

    const rangMetier = recosMetier.indexOf(o.slug);
    if (rangMetier >= 0) {
      score += [4, 3, 2][rangMetier] ?? 0;
      raisons.push('recommandé sur la fiche de votre métier');
    }
    if (reponses.besoinComptePro) {
      if (o.comptePro === true) {
        score += 3;
        raisons.push('compte professionnel intégré');
      } else if (o.comptePro === null) requisAConfirmer.push('compte professionnel intégré');
    }
    if (reponses.expertComptable) {
      if (o.lienExpertComptable === true) {
        score += 2;
        raisons.push('accès dédié pour l’expert-comptable');
      } else if (o.lienExpertComptable === null) aConfirmer.push('accès pour l’expert-comptable');
      else manques.push('accès pour l’expert-comptable');
    }
    if (reponses.statut === 'micro' && o.cibles.some((c) => c.toLowerCase().includes('micro'))) {
      score += 2;
      raisons.push('cible les micro-entrepreneurs');
    }
    if (reponses.statut === 'societe' && o.cibles.some((c) => /\b(?:tpe|pme)\b|sociét/i.test(c))) {
      score += 6;
      raisons.push('cible les entreprises et sociétés (TPE/PME)');
    }
    if (
      reponses.statut === 'societe' &&
      o.cibles.every((c) => /micro|indépendant|freelance/i.test(c))
    ) {
      score -= 2;
      aConfirmer.push('adaptation à une société et à une équipe');
    }
    if (reponses.facturesParMois === 'plus-50') {
      if (o.compta === true) {
        score += 1;
        raisons.push('comptabilité intégrée, utile à ce volume');
      } else if (o.compta === null) aConfirmer.push('comptabilité intégrée');
      else manques.push('comptabilité intégrée');
    }
    for (const f of indispensables) {
      const v = o.fonctions?.[f];
      if (v === true) raisons.push(`${LIBELLES_FONCTIONS[f]} (vérifié)`);
      else if (v !== false) requisAConfirmer.push(LIBELLES_FONCTIONS[f]);
    }
    return {
      o,
      score,
      raisons,
      aConfirmer: [...requisAConfirmer, ...aConfirmer],
      manques,
      conditionnel: requisAConfirmer.length > 0,
    };
  });

  // L'ordre alphabétique ne sert qu'à afficher les ex æquo dans un ordre stable :
  // il ne désigne jamais un gagnant (exAequo).
  const tries = scores.sort((a, b) => b.score - a.score || a.o.nom.localeCompare(b.o.nom, 'fr'));

  const versReco = (s: (typeof tries)[number]): Recommandation => ({
    slug: s.o.slug,
    nom: s.o.nom,
    justification: justifier(s.o, reponses, recosMetier.includes(s.o.slug)),
    recommandeParMetier: recosMetier.includes(s.o.slug),
    raisons: s.raisons,
    aConfirmer: s.aConfirmer,
    manques: s.manques,
  });

  const confirmes = tries.filter((s) => !s.conditionnel);
  const [premier, ...reste] = confirmes;
  const exAequo = premier ? confirmes.filter((s) => s.score === premier.score) : [];

  return {
    recommande: premier ? versReco(premier) : null,
    alternatives: reste.slice(0, 2).map(versReco),
    exAequo: exAequo.length > 1 ? exAequo.map(versReco) : [],
    aEtudier: tries
      .filter((s) => s.conditionnel)
      .slice(0, 5)
      .map(versReco),
    exclus,
  };
}
