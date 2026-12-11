/** Only these editorial actions are measured. No arbitrary referrer, URL, UTM,
 * form input, session ID or user-provided string enters the event. */
export const PARCOURS = {
  'accueil-quiz': {
    origine: 'Accueil',
    action: 'Ouvrir le quiz',
    href: '/outils/quiz',
    libelle: 'Trouver mon logiciel',
  },
  'accueil-comparateur': {
    origine: 'Accueil',
    action: 'Ouvrir le comparateur',
    href: '/outils/comparateur',
    libelle: 'Comparer les logiciels',
  },
  'accueil-recherche-metier': {
    origine: 'Accueil',
    action: 'Ouvrir une fiche ou famille depuis la recherche métier',
    href: '/#acces-familles',
    libelle: 'Trouver son métier',
  },
  'catalogue-comparateur': {
    origine: 'Catalogue',
    action: 'Ouvrir le comparateur avec une sélection',
    href: '/outils/comparateur',
    libelle: 'Comparer ma sélection',
  },
  'fiche-metier-quiz': {
    origine: 'Fiches métier',
    action: 'Ouvrir le quiz prérempli',
    href: '/outils/quiz',
    libelle: 'Affiner selon mon profil',
  },
  'fiche-metier-comparateur': {
    origine: 'Fiches métier',
    action: 'Comparer les solutions éditoriales',
    href: '/outils/comparateur',
    libelle: 'Comparer ces logiciels',
  },
  'fiche-logiciel-comparateur': {
    origine: 'Fiches logiciel',
    action: 'Comparer depuis la synthèse',
    href: '/outils/comparateur',
    libelle: "Comparer avec d'autres logiciels",
  },
  'quiz-comparateur': {
    origine: 'Résultat du quiz',
    action: 'Comparer les solutions retenues',
    href: '/outils/comparateur',
    libelle: 'Comparer les solutions retenues',
  },
  'coach-comparateur': {
    origine: 'Résultat du diagnostic',
    action: 'Comparer les solutions retenues',
    href: '/outils/comparateur',
    libelle: 'Comparer les solutions retenues',
  },
  'accueil-flux': {
    origine: 'Accueil',
    action: 'Simuler mes flux',
    href: '/outils/flux',
    libelle: 'Identifier mes flux',
  },
  'guide-flux-simulateur': {
    origine: 'Guide e-invoicing / e-reporting',
    action: 'Simuler mes flux',
    href: '/outils/flux',
    libelle: 'Identifier mes obligations par opération',
  },
  'guide-caisse-flux': {
    origine: 'Guide caisse',
    action: 'Simuler mes flux',
    href: '/outils/flux',
    libelle: 'Simuler mes flux de vente',
  },
  'guide-caisse-comparateur': {
    origine: 'Guide caisse',
    action: 'Comparer les logiciels',
    href: '/outils/comparateur',
    libelle: 'Comparer les services des plateformes',
  },
  'guide-associations-flux': {
    origine: 'Guide associations',
    action: 'Simuler mes flux',
    href: '/outils/flux',
    libelle: 'Vérifier mes flux si je suis assujetti',
  },
  'guide-associations-gratuit': {
    origine: 'Guide associations',
    action: 'Comparer les offres gratuites',
    href: '/guides/logiciel-facturation-electronique-gratuit',
    libelle: 'Comparer les offres gratuites',
  },
  'guide-sci-flux': {
    origine: 'Guide SCI',
    action: 'Simuler mes flux',
    href: '/outils/flux',
    libelle: 'Vérifier les flux de ma SCI',
  },
  'guide-sci-gratuit': {
    origine: 'Guide SCI',
    action: 'Comparer les offres gratuites',
    href: '/guides/logiciel-facturation-electronique-gratuit',
    libelle: 'Comparer les offres pour la réception',
  },
  'guide-gratuit-donnees': {
    origine: 'Guide gratuit',
    action: 'Consulter les données',
    href: '/ressources',
    libelle: 'Télécharger les données du comparatif',
  },
  'guide-gratuit-comparateur': {
    origine: 'Guide gratuit',
    action: 'Comparer les logiciels',
    href: '/outils/comparateur',
    libelle: 'Choisir jusqu’à quatre logiciels et comparer aussi leurs fonctions et coûts',
  },
  'guide-prix-comparateur': {
    origine: 'Guide prix',
    action: 'Comparer les logiciels',
    href: '/outils/comparateur',
    libelle: 'Comparer les abonnements relevés',
  },
  'famille-commerce-caisse': {
    origine: 'Famille commerce',
    action: 'Lire le guide caisse',
    href: '/guides/e-reporting-caisse-commerce',
    libelle: 'Votre caisse et le e-reporting',
  },
  'famille-restauration-caisse': {
    origine: 'Famille restauration',
    action: 'Lire le guide caisse',
    href: '/guides/e-reporting-caisse-commerce',
    libelle: 'Relier la caisse au e-reporting',
  },
  'metier-commerce-caisse': {
    origine: 'Fiches métier commerce',
    action: 'Lire le guide caisse',
    href: '/guides/e-reporting-caisse-commerce',
    libelle: 'Préparer les remontées de caisse',
  },
  'metier-restauration-caisse': {
    origine: 'Fiches métier restauration',
    action: 'Lire le guide caisse',
    href: '/guides/e-reporting-caisse-commerce',
    libelle: 'Préparer les remontées de caisse',
  },
  'flux-comparateur': {
    origine: 'Simulateur de flux',
    action: 'Comparer les logiciels',
    href: '/outils/comparateur',
    libelle: 'Comparer les logiciels',
  },
  'flux-gratuit': {
    origine: 'Simulateur de flux',
    action: 'Comparer les offres gratuites',
    href: '/guides/logiciel-facturation-electronique-gratuit',
    libelle: 'Examiner les offres gratuites',
  },
  'ressources-csv': {
    origine: 'Données publiques',
    action: 'Clic vers le CSV',
    href: '/donnees/offres-pa.csv',
    libelle: 'Télécharger le CSV',
  },
  'ressources-json': {
    origine: 'Données publiques',
    action: 'Clic vers le JSON',
    href: '/donnees/offres-pa.json',
    libelle: 'Télécharger le JSON',
  },
} as const;

export type IdParcours = keyof typeof PARCOURS;
export function estParcours(v: unknown): v is IdParcours {
  return typeof v === 'string' && Object.hasOwn(PARCOURS, v);
}
export function donneesParcours(id: IdParcours) {
  return PARCOURS[id];
}
