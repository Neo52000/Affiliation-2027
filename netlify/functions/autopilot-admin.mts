import { getStore } from '@netlify/blobs';
import type { Config } from '@netlify/functions';
import { ADMIN } from '../../src/config.ts';
import { verificateurGitHub } from '../../src/lib/mesure.ts';
import { traiterAutopilot } from '../../src/lib/autopilot-admin.ts';
import { genererRapport } from '../../src/lib/autopilot-serveur.ts';
import partenaires from '../../src/data/partenaires-radar.json';
export default async function handler(req: Request): Promise<Response> {
  const store = getStore({ name: 'autopilot', consistency: 'strong' });
  return traiterAutopilot(req, {
    magasin: {
      get: (cle) => store.get(cle, { type: 'json' }),
      set: (cle, valeur) => store.setJSON(cle, valeur),
    },
    partenaires,
    verifierJeton: verificateurGitHub(
      `${ADMIN.depot.proprietaire}/${ADMIN.depot.nom}`,
      (url, init) => fetch(url, { ...init, redirect: 'error', signal: AbortSignal.timeout(6000) }),
    ),
    controler: (p) => genererRapport(p, (n) => process.env[n]),
  });
}
export const config: Config = {
  path: '/api/autopilot',
  method: ['GET', 'POST'],
  rateLimit: {
    action: 'rate_limit',
    aggregateBy: ['ip', 'domain'],
    windowSize: 60,
    windowLimit: 15,
  },
};
