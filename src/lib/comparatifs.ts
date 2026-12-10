/**
 * Comparatifs deux à deux des outils principaux.
 *
 * L'ordre fixe les URL (`/comparatif/tiime-vs-qonto`, jamais l'inverse) : il est
 * partagé par la page comparatif, les pages métier et les fiches outil pour
 * qu'aucun lien ne mène à une paire inexistante.
 */
export const HISTORIQUES = ['tiime', 'qonto', 'pennylane', 'abby', 'indy', 'shine'] as const;
export const ORDRE_COMPARATIFS = [
  ...HISTORIQUES,
  'axonaut',
  'dougs',
  'sellsy',
  'odoo',
  'macompta',
  'kolecto',
  'super-pdp',
  'b2brouter',
  'vosfactures',
  'sage',
  'cegid',
  'jefacture',
] as const;
// Comparaisons éditoriales utiles et ciblées, sans génération de pages combinatoire.
const CHOIX: [string, string][] = [
  ['axonaut', 'pennylane'],
  ['axonaut', 'sellsy'],
  ['axonaut', 'odoo'],
  ['axonaut', 'qonto'],
  ['axonaut', 'tiime'],
  ['dougs', 'indy'],
  ['dougs', 'tiime'],
  ['dougs', 'abby'],
  ['sellsy', 'odoo'],
  ['sellsy', 'pennylane'],
  ['macompta', 'indy'],
  ['macompta', 'dougs'],
  ['macompta', 'sage'],
  ['kolecto', 'pennylane'],
  ['kolecto', 'tiime'],
  ['super-pdp', 'b2brouter'],
  ['super-pdp', 'macompta'],
  ['b2brouter', 'vosfactures'],
  ['vosfactures', 'abby'],
  ['vosfactures', 'dougs'],
  ['sage', 'cegid'],
  ['sage', 'odoo'],
  ['cegid', 'pennylane'],
  ['jefacture', 'pennylane'],
  ['jefacture', 'kolecto'],
];

const rang = (slug: string): number => {
  const i = (ORDRE_COMPARATIFS as readonly string[]).indexOf(slug);
  if (i === -1) throw new Error(`comparatifs : outil hors liste « ${slug} »`);
  return i;
};

/** Les deux slugs dans l'ordre de l'URL. */
export function paireOrdonnee(a: string, b: string): [string, string] {
  if (a === b) throw new Error(`comparatifs : paire d'un outil avec lui-même « ${a} »`);
  return rang(a) < rang(b) ? [a, b] : [b, a];
}

/** URL du comparatif de deux outils, quel que soit l'ordre des arguments. */
export function urlComparatif(a: string, b: string): string {
  const [x, y] = paireOrdonnee(a, b);
  return `/comparatif/${x}-vs-${y}`;
}

/** Conserve les 15 URL historiques et ajoute les comparatifs choisis. */
export function toutesLesPaires(): [string, string][] {
  return [
    ...HISTORIQUES.flatMap((a, i) => HISTORIQUES.slice(i + 1).map((b): [string, string] => [a, b])),
    ...CHOIX.map(([a, b]) => paireOrdonnee(a, b)),
  ];
}
export function estComparatifPublie(a: string, b: string): boolean {
  return (
    a !== b && toutesLesPaires().some(([x, y]) => (x === a && y === b) || (x === b && y === a))
  );
}

/**
 * Verdict d'un profil pour une paire, sans jamais lire une donnée inconnue
 * (null) comme une absence : « à confirmer » n'est pas « non ».
 * `porte` : true = répond au besoin (vérifié), false = n'y répond pas, null = inconnu.
 */
export function verdictProfil(
  outils: [{ nom: string; porte: boolean | null }, { nom: string; porte: boolean | null }],
): string {
  const oui = outils.filter((o) => o.porte === true);
  const inconnus = outils.filter((o) => o.porte === null);
  const non = outils.filter((o) => o.porte === false);
  if (oui.length === 2) return 'Les deux répondent à ce besoin d’après leur périmètre vérifié.';
  if (oui.length === 1) {
    return inconnus.length === 1
      ? `${oui[0]!.nom}, d'après le périmètre vérifié ; pour ${inconnus[0]!.nom}, donnée à confirmer sur son site.`
      : `${oui[0]!.nom}, d'après le périmètre vérifié à ce jour.`;
  }
  if (inconnus.length === 2) {
    return 'Non confirmé pour l’un comme pour l’autre : vérifiez sur leurs sites avant de choisir.';
  }
  if (inconnus.length === 1) {
    return `${non[0]!.nom} n'y répond pas d'après son périmètre vérifié ; pour ${inconnus[0]!.nom}, donnée à confirmer sur son site.`;
  }
  return 'Aucun des deux ne répond à ce besoin d’après leur périmètre vérifié : comparez avec les autres logiciels.';
}
