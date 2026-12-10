import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { donneesPubliques, csvOffres } from '../../lib/donnees-publiques';
import registre from '../../data/plateformes-agreees.json';
import { SITE } from '../../config';
export const GET: APIRoute = async () => {
  const d = donneesPubliques(
    (await getCollection('outils')).map((o) => o.data),
    {
      date_registre: registre.provenance.date_registre,
      source_officielle: registre.provenance.source_officielle,
    },
    SITE.url,
  );
  return new Response(csvOffres(d), { headers: { 'Content-Type': 'text/csv; charset=utf-8' } });
};
