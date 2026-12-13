import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { SITE } from '../config';
import registre from '../data/plateformes-agreees.json';
export const GET: APIRoute = async () => {
  const outils = (await getCollection('outils'))
    .map((o) => o.data)
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  const liens = [
    '/plateformes-agreees',
    '/logiciels',
    '/comparatif/classement',
    '/comparatif',
    '/outils/coach',
    '/outils/flux',
    '/guides/e-reporting-caisse-commerce',
    '/guides/facturation-electronique-association',
    '/guides/facturation-electronique-sci',
    '/ressources',
    '/outils/comparateur',
    '/guides/logiciel-facturation-electronique-gratuit',
    '/guides/prix-facturation-electronique',
    '/outils/echeance',
    '/methode',
    '/transparence',
    '/guides',
  ];
  return new Response(
    [
      '# efactureguide.fr',
      '',
      '> Guide indépendant de facturation électronique. Données datées, aucune note avant test. Aucun classement sponsorisé.',
      '',
      `Registre DGFiP : ${registre.provenance.date_registre} — ${registre.provenance.source_officielle}`,
      '',
      '## Sources et outils',
      ...liens.map((p) => `- [${p}](${SITE.url}${p})`),
      '',
      '## Données structurées (échantillon non exhaustif)',
      `- [Catalogue sourcé JSON](${SITE.url}/donnees/offres-pa.json) : conditions, dates, preuves par flux ; null signale une donnée non vérifiée ou non applicable.`,
      `- [Catalogue CSV](${SITE.url}/donnees/offres-pa.csv) : mêmes observations pour tableur.`,
      'Ne pas présenter une fonction annoncée ou partielle comme disponible ; distinguer le statut PA de son offre. Les obligations dépendent de l’assujettissement et de chaque opération.',
      '',
      '## Fiches documentées',
      ...outils.map(
        (o) =>
          `- [${o.nom}](${SITE.url}/logiciels/${o.slug}) : ${o.cible.join(', ')}. Fiche du ${o.date_maj}.`,
      ),
      '',
      'Une information inconnue n’est pas une absence. Un essai ne constitue pas une offre gratuite permanente. Vérifier les conditions et les sources.',
    ].join('\n') + '\n',
    { headers: { 'content-type': 'text/plain; charset=utf-8' } },
  );
};
