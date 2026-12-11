import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { donneesPubliques } from '../../lib/donnees-publiques';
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
  return new Response(JSON.stringify(d, null, 2) + '\n', {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
