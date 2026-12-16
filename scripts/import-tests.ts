/**
 * Importe la grille du kit de test dans les fiches.
 *
 *   pnpm tests:grille              crée docs/kit-test/grille-tests.csv (s'il n'existe pas)
 *   pnpm tests:import              aperçu : ce qui changerait, sans rien écrire
 *   pnpm tests:import --ecrire     écrit les fiches puis les formate
 *
 * Chemin de grille personnalisé : --grille=chemin.csv
 * Chaque fiche modifiée est validée par les schémas du site avant écriture.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SITE } from '../src/config.ts';
import {
  analyserLigne,
  appliquerResultat,
  grilleVide,
  lignesGrille,
} from '../src/lib/import-tests.ts';
import { ficheTestSchema, outilSchema } from '../src/lib/schemas.ts';

const ROOT = join(import.meta.dirname, '..');
const DIR_OUTILS = join(ROOT, 'src/content/outils');
const DIR_TESTS = join(ROOT, 'src/content/tests');
const args = process.argv.slice(2);
const grille =
  args.find((a) => a.startsWith('--grille='))?.slice('--grille='.length) ??
  join(ROOT, 'docs/kit-test/grille-tests.csv');

const lire = (p: string) => JSON.parse(readFileSync(p, 'utf8')) as Record<string, unknown>;

if (args.includes('--grille-vide')) {
  if (existsSync(grille)) {
    console.error(`${grille} existe déjà : rien n'est écrasé.`);
    process.exit(1);
  }
  const outils = readdirSync(DIR_OUTILS)
    .filter((f) => f.endsWith('.json'))
    .map((f) => lire(join(DIR_OUTILS, f)) as { slug: string; nom: string });
  writeFileSync(grille, grilleVide(outils));
  console.log(`Grille créée : ${grille} (${outils.length} logiciels)`);
  process.exit(0);
}

const ecrire = args.includes('--ecrire');
const aujourdhui = new Date().toISOString().slice(0, 10);
const ecrits: string[] = [];
let testes = 0;

for (const ligne of lignesGrille(readFileSync(grille, 'utf8'))) {
  const r = analyserLigne(ligne, aujourdhui);
  if (!r) continue;
  const cheminTest = join(DIR_TESTS, `${r.slug}.json`);
  const cheminOutil = join(DIR_OUTILS, `${r.slug}.json`);
  if (!existsSync(cheminTest) || !existsSync(cheminOutil)) {
    throw new Error(`${r.slug} : aucune fiche outil ou de test à ce nom`);
  }
  const { ficheTest, ficheOutil } = appliquerResultat(
    r,
    lire(cheminTest),
    lire(cheminOutil),
    `${SITE.url}/logiciels/${r.slug}`,
  );
  ficheTestSchema.parse(ficheTest);
  outilSchema.parse(ficheOutil);
  testes++;
  console.log(
    `${r.slug} : testé le ${r.date_test} par ${r.testeur}, ` +
      `première facture ${r.duree_premiere_facture_min ?? '—'} min, ` +
      `${Object.keys(r.fonctions).length} fonction(s) confirmée(s), ` +
      `note finale ${r.notes?.finale ?? 'non publiée'}`,
  );
  for (const o of r.observations) console.log(`   · ${o}`);
  if (ecrire) {
    writeFileSync(cheminTest, JSON.stringify(ficheTest, null, 2) + '\n');
    writeFileSync(cheminOutil, JSON.stringify(ficheOutil, null, 2) + '\n');
    ecrits.push(cheminTest, cheminOutil);
  }
}

if (testes === 0) console.log('Aucune ligne remplie : toutes les fiches restent « Test à venir ».');
else if (!ecrire) console.log(`\n${testes} fiche(s) prête(s). Relancer avec --ecrire pour écrire.`);
else {
  execFileSync('pnpm', ['exec', 'prettier', '--write', ...ecrits], { cwd: ROOT, stdio: 'ignore' });
  console.log(`\n${testes} fiche(s) écrite(s). Vérifier ensuite : pnpm test && pnpm build`);
}
