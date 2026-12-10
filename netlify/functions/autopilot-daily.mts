import { getStore } from '@netlify/blobs';
import type { Config } from '@netlify/functions';
import { genererRapport } from '../../src/lib/autopilot-serveur.ts';
import type { RapportAutopilot } from '../../src/lib/autopilot-modele.ts';
export default async function handler(): Promise<Response> {
  const store = getStore({ name: 'autopilot', consistency: 'strong' });
  const prec = (await store.get('rapport', { type: 'json' })) as RapportAutopilot | null;
  const rapport = await genererRapport(prec, (n) => process.env[n]);
  await store.setJSON('rapport', rapport);
  console.log('autopilot : sources contrôlées', rapport.sources.length);
  return new Response(null, { status: 204 });
}
export const config: Config = {
  schedule: '15 5 * * *',
};
