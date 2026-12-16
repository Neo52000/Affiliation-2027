/**
 * Import des résultats de test réel depuis la grille du kit de test
 * (`docs/kit-test/grille-tests.csv`, séparateur « ; », une ligne par logiciel).
 *
 * Une ligne sans `date_test` est ignorée : le logiciel reste « Test à venir ».
 * Une ligne remplie produit une mise à jour de la fiche de test (statut, date,
 * testeur, résultats) et de la fiche outil (statut, fonctions confirmées, notes).
 * Rien n'est déduit : seules les cases remplies par le testeur sont reprises.
 */
import { FONCTIONS_OUTIL } from './schemas.ts';

export const COLONNES_FONCTIONS = FONCTIONS_OUTIL;

export const COLONNES_NOTES = [
  'note_conformite',
  'note_prix',
  'note_simplicite',
  'note_fonctionnalites_metier',
  'note_support',
  'note_perennite',
] as const;

/** Pondération publique de /methode, dans l'ordre de COLONNES_NOTES. */
export const POIDS_NOTES: Record<(typeof COLONNES_NOTES)[number], number> = {
  note_conformite: 25,
  note_prix: 20,
  note_simplicite: 20,
  note_fonctionnalites_metier: 20,
  note_support: 10,
  note_perennite: 5,
};

export const COLONNES_GRILLE = [
  'slug',
  'logiciel',
  'date_test',
  'testeur',
  'duree_premiere_facture_min',
  'essai_sans_carte',
  'import_facturx',
  'support_delai_h',
  'support_reponse_utile',
  'prix_affiche_ht_mois',
  'prix_premier_prelevement_ht',
  ...COLONNES_FONCTIONS,
  ...COLONNES_NOTES,
  'observations',
] as const;

export type LigneGrille = Record<(typeof COLONNES_GRILLE)[number], string>;

export interface ResultatLigne {
  slug: string;
  date_test: string;
  testeur: string;
  duree_premiere_facture_min: number | null;
  observations: string[];
  fonctions: Partial<Record<(typeof COLONNES_FONCTIONS)[number], boolean>>;
  notes: {
    conformite: number;
    prix: number;
    simplicite: number;
    fonctionnalites_metier: number;
    support: number;
    perennite: number;
    finale: number;
  } | null;
}

/** Découpe un CSV « ; » (export Excel ou LibreOffice), guillemets gérés. */
export function lireCsv(texte: string): string[][] {
  const lignes: string[][] = [];
  let champ = '';
  let ligne: string[] = [];
  let entreGuillemets = false;
  const t = texte.replace(/^\uFEFF/, '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (entreGuillemets) {
      if (c === '"' && t[i + 1] === '"') {
        champ += '"';
        i++;
      } else if (c === '"') entreGuillemets = false;
      else champ += c;
    } else if (c === '"') entreGuillemets = true;
    else if (c === ';') {
      ligne.push(champ);
      champ = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      ligne.push(champ);
      if (ligne.some((v) => v.trim() !== '')) lignes.push(ligne);
      ligne = [];
      champ = '';
    } else champ += c;
  }
  ligne.push(champ);
  if (ligne.some((v) => v.trim() !== '')) lignes.push(ligne);
  return lignes;
}

export function lignesGrille(texte: string): LigneGrille[] {
  const [entete, ...corps] = lireCsv(texte);
  if (!entete) throw new Error('Grille vide');
  const noms = entete.map((n) => n.trim());
  const manquantes = COLONNES_GRILLE.filter((c) => !noms.includes(c));
  if (manquantes.length) throw new Error(`Colonnes manquantes : ${manquantes.join(', ')}`);
  return corps.map((valeurs) => {
    const l = {} as LigneGrille;
    for (const c of COLONNES_GRILLE) l[c] = (valeurs[noms.indexOf(c)] ?? '').trim();
    return l;
  });
}

function nombre(v: string, champ: string, slug: string, min = 0, max = Infinity): number | null {
  if (v === '') return null;
  const n = Number(v.replace(',', '.'));
  if (!Number.isFinite(n) || n < min || n > max) {
    throw new Error(`${slug} : ${champ} invalide (« ${v} »)`);
  }
  return n;
}

function ouiNon(v: string, champ: string, slug: string): boolean | null {
  const x = v.toLowerCase();
  if (x === '') return null;
  if (x === 'oui') return true;
  if (x === 'non') return false;
  throw new Error(`${slug} : ${champ} attend « oui », « non » ou vide (« ${v} »)`);
}

const euros = (n: number) => `${n.toFixed(2).replace('.', ',')} € HT`;

/**
 * Convertit une ligne remplie en résultat, ou null si la ligne n'est pas
 * encore testée (date vide). Lève une erreur explicite sur toute case invalide.
 */
export function analyserLigne(l: LigneGrille, aujourdhui: string): ResultatLigne | null {
  const slug = l.slug;
  if (!/^[a-z0-9-]+$/.test(slug)) throw new Error(`Slug invalide : « ${slug} »`);
  if (l.date_test === '') return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(l.date_test) || Number.isNaN(Date.parse(l.date_test))) {
    throw new Error(`${slug} : date_test au format AAAA-MM-JJ attendu (« ${l.date_test} »)`);
  }
  if (l.date_test > aujourdhui) throw new Error(`${slug} : date_test dans le futur`);
  if (l.testeur === '') throw new Error(`${slug} : testeur obligatoire`);

  const duree = nombre(l.duree_premiere_facture_min, 'duree_premiere_facture_min', slug, 0, 10000);
  const observations: string[] = [];
  if (duree === null) {
    observations.push('Première facture non émise pendant le test.');
  }
  const essai = ouiNon(l.essai_sans_carte, 'essai_sans_carte', slug);
  if (essai !== null) {
    observations.push(
      essai
        ? 'Inscription possible sans carte bancaire.'
        : 'Carte bancaire demandée à l’inscription.',
    );
  }
  const fx = l.import_facturx.toLowerCase();
  if (fx !== '') {
    const textes: Record<string, string> = {
      oui: 'Facture Factur-X de test importée et lue correctement (montants, TVA, parties).',
      partiel: 'Facture Factur-X de test importée, lecture incomplète à corriger à la main.',
      non: 'Facture Factur-X de test non importable.',
    };
    const texte = textes[fx];
    if (!texte) throw new Error(`${slug} : import_facturx attend oui, partiel, non ou vide`);
    observations.push(texte);
  }
  const delai = nombre(l.support_delai_h, 'support_delai_h', slug);
  const utile = ouiNon(l.support_reponse_utile, 'support_reponse_utile', slug);
  if (delai !== null) {
    const h = delai < 1 ? 'moins d’une heure' : `${Math.round(delai)} h`;
    observations.push(
      `Support : réponse en ${h}${utile === null ? '' : utile ? ', utile' : ', sans réponse à la question'}.`,
    );
  } else if (l.support_delai_h === '' && utile !== null) {
    throw new Error(`${slug} : support_reponse_utile sans support_delai_h`);
  }
  const affiche = nombre(l.prix_affiche_ht_mois, 'prix_affiche_ht_mois', slug);
  const preleve = nombre(l.prix_premier_prelevement_ht, 'prix_premier_prelevement_ht', slug);
  if (affiche !== null) observations.push(`Prix affiché : ${euros(affiche)} par mois.`);
  if (preleve !== null) observations.push(`Premier prélèvement : ${euros(preleve)}.`);
  for (const o of l.observations.split('|')) if (o.trim()) observations.push(o.trim());

  const fonctions: ResultatLigne['fonctions'] = {};
  for (const f of COLONNES_FONCTIONS) {
    const v = ouiNon(l[f], f, slug);
    if (v !== null) fonctions[f] = v;
  }

  const valeurs = COLONNES_NOTES.map((c) => nombre(l[c], c, slug, 0, 10));
  const remplies = valeurs.filter((v) => v !== null).length;
  let notes: ResultatLigne['notes'] = null;
  if (remplies > 0 && remplies < COLONNES_NOTES.length) {
    throw new Error(`${slug} : les 6 notes sont toutes remplies ou toutes vides`);
  }
  if (remplies === COLONNES_NOTES.length) {
    const [conformite, prix, simplicite, fonctionnalites_metier, support, perennite] = valeurs as [
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    const finale =
      COLONNES_NOTES.reduce((s, c, i) => s + (valeurs[i] as number) * POIDS_NOTES[c], 0) / 100;
    notes = {
      conformite,
      prix,
      simplicite,
      fonctionnalites_metier,
      support,
      perennite,
      finale: Math.round(finale * 10) / 10,
    };
  }

  return {
    slug,
    date_test: l.date_test,
    testeur: l.testeur,
    duree_premiere_facture_min: duree,
    observations,
    fonctions,
    notes,
  };
}

type Json = Record<string, unknown>;

/** Applique un résultat à la fiche de test et à la fiche outil (copies). */
export function appliquerResultat(
  r: ResultatLigne,
  ficheTest: Json,
  ficheOutil: Json,
  urlFiche: string,
): { ficheTest: Json; ficheOutil: Json } {
  const test = {
    ...ficheTest,
    statut: 'teste',
    date_test: r.date_test,
    testeur: r.testeur,
    resultats: {
      duree_premiere_facture_min: r.duree_premiere_facture_min,
      observations: r.observations,
    },
  };
  const outil: Json = {
    ...ficheOutil,
    statut_test: 'teste',
    fonctionnalites: { ...(ficheOutil.fonctionnalites as Json), ...r.fonctions },
    date_maj: r.date_test > String(ficheOutil.date_maj) ? r.date_test : ficheOutil.date_maj,
  };
  if (r.notes) outil.notes = r.notes;
  const objet = `Test réel du ${r.date_test} (protocole /methode)`;
  const sources = (ficheOutil.sources as Json[]).filter((s) => s.objet !== objet);
  outil.sources = [...sources, { objet, url: urlFiche, date_releve: r.date_test }];
  return { ficheTest: test, ficheOutil: outil };
}

/** En-tête et lignes vides de la grille, une par logiciel. */
export function grilleVide(outils: { slug: string; nom: string }[]): string {
  const lignes = [COLONNES_GRILLE.join(';')];
  for (const o of [...outils].sort((a, b) => a.slug.localeCompare(b.slug))) {
    lignes.push(
      COLONNES_GRILLE.map((c) => (c === 'slug' ? o.slug : c === 'logiciel' ? o.nom : '')).join(';'),
    );
  }
  return lignes.join('\n') + '\n';
}
