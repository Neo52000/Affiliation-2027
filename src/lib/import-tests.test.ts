import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  COLONNES_GRILLE,
  POIDS_NOTES,
  analyserLigne,
  appliquerResultat,
  grilleVide,
  lignesGrille,
  type LigneGrille,
} from './import-tests';
import { ficheTestSchema, outilSchema } from './schemas';

const ROOT = join(__dirname, '../..');
const vide = (): LigneGrille =>
  Object.fromEntries(COLONNES_GRILLE.map((c) => [c, ''])) as LigneGrille;
const ligne = (v: Partial<LigneGrille>): LigneGrille => ({
  ...vide(),
  slug: 'abby',
  logiciel: 'Abby',
  ...v,
});

describe('import des tests réels', () => {
  it('toutes les fiches de test suivent le même protocole (affiché sur /methode)', () => {
    const dir = join(ROOT, 'src/content/tests');
    const protocoles = readdirSync(dir).map((f) =>
      JSON.stringify(JSON.parse(readFileSync(join(dir, f), 'utf8')).protocole),
    );
    expect(new Set(protocoles).size).toBe(1);
  });

  it('la pondération des notes totalise 100 %', () => {
    expect(Object.values(POIDS_NOTES).reduce((a, b) => a + b, 0)).toBe(100);
  });

  it('ignore une ligne sans date : le logiciel reste « Test à venir »', () => {
    expect(analyserLigne(ligne({}), '2026-12-16')).toBeNull();
  });

  it('refuse une date future et un testeur absent', () => {
    expect(() =>
      analyserLigne(ligne({ date_test: '2027-01-01', testeur: 'X' }), '2026-12-16'),
    ).toThrow(/futur/);
    expect(() => analyserLigne(ligne({ date_test: '2026-12-10' }), '2026-12-16')).toThrow(
      /testeur/,
    );
  });

  it('refuse des notes partielles et une valeur oui/non invalide', () => {
    const base = { date_test: '2026-12-10', testeur: 'É. R.' };
    expect(() => analyserLigne(ligne({ ...base, note_prix: '7' }), '2026-12-16')).toThrow(
      /6 notes/,
    );
    expect(() => analyserLigne(ligne({ ...base, compta: 'peut-être' }), '2026-12-16')).toThrow(
      /oui/,
    );
  });

  it('convertit une ligne complète et calcule la note finale pondérée', () => {
    const r = analyserLigne(
      ligne({
        date_test: '2026-12-10',
        testeur: 'É. R.',
        duree_premiere_facture_min: '12',
        essai_sans_carte: 'oui',
        import_facturx: 'partiel',
        support_delai_h: '26',
        support_reponse_utile: 'oui',
        prix_affiche_ht_mois: '9,90',
        compta: 'non',
        lien_expert_comptable: 'oui',
        note_conformite: '10',
        note_prix: '8',
        note_simplicite: '9',
        note_fonctionnalites_metier: '7',
        note_support: '6',
        note_perennite: '8',
        observations: 'Relances automatiques incluses | Export FEC en un clic',
      }),
      '2026-12-16',
    );
    expect(r?.duree_premiere_facture_min).toBe(12);
    expect(r?.fonctions).toEqual({ compta: false, lien_expert_comptable: true });
    // 10×25 + 8×20 + 9×20 + 7×20 + 6×10 + 8×5 = 830 → 8,3
    expect(r?.notes?.finale).toBe(8.3);
    expect(r?.observations).toContain('Support : réponse en 26 h, utile.');
    expect(r?.observations).toContain('Prix affiché : 9,90 € HT par mois.');
    expect(r?.observations.at(-1)).toBe('Export FEC en un clic');
  });

  it('produit des fiches conformes aux schémas du site', () => {
    const r = analyserLigne(
      ligne({ date_test: '2026-12-10', testeur: 'É. R.', duree_premiere_facture_min: '15' }),
      '2026-12-16',
    );
    const lire = (p: string) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
    const { ficheTest, ficheOutil } = appliquerResultat(
      r!,
      lire('src/content/tests/abby.json'),
      lire('src/content/outils/abby.json'),
      'https://example.org/logiciels/abby',
    );
    expect(ficheTestSchema.parse(ficheTest).statut).toBe('teste');
    const outil = outilSchema.parse(ficheOutil);
    expect(outil.statut_test).toBe('teste');
    expect(outil.notes.finale).toBeNull();
    expect(outil.sources.at(-1)?.url).toBe('https://example.org/logiciels/abby');
  });

  it('relit la grille vide générée, avec Excel (BOM, CRLF, guillemets)', () => {
    const g = grilleVide([
      { slug: 'b', nom: 'B' },
      { slug: 'a', nom: 'A; « x »' },
    ]);
    expect(lignesGrille(g).map((l) => l.slug)).toEqual(['a', 'b']);
    const excel =
      '\uFEFF' +
      COLONNES_GRILLE.join(';') +
      '\r\n' +
      COLONNES_GRILLE.map((c) =>
        c === 'slug' ? 'abby' : c === 'observations' ? '"a; ""b"""' : '',
      ).join(';') +
      '\r\n';
    expect(lignesGrille(excel)[0]?.observations).toBe('a; "b"');
  });
});
