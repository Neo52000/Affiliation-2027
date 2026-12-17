import { DatabaseSync } from 'node:sqlite';
import { createHmac, randomBytes } from 'node:crypto';
import { it, expect } from 'vitest';
import { livraisonLocale } from './livraison-locale';

async function scenario(paye = true) {
  const db = new DatabaseSync(':memory:');
  const secret = randomBytes(32).toString('hex');
  let commande = '';
  const id = 'cs_test_simulation';
  const service = livraisonLocale(db, 'sk_test_' + 'simulation', secret, async (_, options) => {
    if (options?.method === 'POST') {
      commande = new URLSearchParams(String(options.body)).get('client_reference_id')!;
      return Response.json({ id, livemode: false, url: 'https://checkout.stripe.com/test' });
    }
    return Response.json({
      id,
      livemode: false,
      mode: 'payment',
      client_reference_id: commande,
      status: 'complete',
      payment_status: paye ? 'paid' : 'unpaid',
      amount_total: 1990,
      currency: 'eur',
      metadata: { produit: 'pack-2027' },
    });
  });
  const { jeton } = await service.commander('<p>Mon dossier</p>');
  function notification(session = id, age = 0) {
    const t = Math.floor(Date.now() / 1000) - age;
    const corps = Buffer.from(
      JSON.stringify({
        type: 'checkout.session.completed',
        livemode: false,
        data: { object: { id: session, client_reference_id: commande } },
      }),
    );
    const signature =
      't=' +
      t +
      ',v1=' +
      createHmac('sha256', secret)
        .update(t + '.')
        .update(corps)
        .digest('hex');
    return [corps, signature] as const;
  }
  return { db, service, jeton, notification };
}

it('protège le dossier avant paiement et accepte les notifications concurrentes sans double déblocage', async () => {
  const { db, service, jeton, notification } = await scenario();
  expect(service.telecharger(jeton).status).toBe(404);
  const avis = notification();
  const avant = db.prepare('SELECT total_changes() AS n').get()?.n;
  expect(await Promise.all([service.notifier(...avis), service.notifier(...avis)])).toEqual([
    true,
    true,
  ]);
  expect(db.prepare('SELECT total_changes() AS n').get()?.n).toBe(Number(avant) + 1);
  expect(service.telecharger('invalide').status).toBe(404);
  expect(await service.telecharger(jeton).text()).toBe('<p>Mon dossier</p>');
  db.prepare('UPDATE commandes_test SET expiration=0').run();
  expect(service.telecharger(jeton).status).toBe(404);
  expect(db.prepare('SELECT * FROM commandes_test').get()).toBeUndefined();
  db.close();
});
it('refuse signature altérée, notification ancienne et session étrangère', async () => {
  const { db, service, jeton, notification } = await scenario();
  const [brut, sig] = notification();
  expect(await service.notifier(Buffer.concat([brut, Buffer.from(' ')]), sig)).toBe(false);
  expect(await service.notifier(...notification(undefined, 360))).toBe(false);
  expect(await service.notifier(...notification('cs_test_autre'))).toBe(false);
  expect(service.telecharger(jeton).status).toBe(404);
  db.close();
});
it('refuse une notification signée tant que la session reste impayée', async () => {
  const { db, service, jeton, notification } = await scenario(false);
  expect(await service.notifier(...notification())).toBe(false);
  expect(service.telecharger(jeton).status).toBe(404);
  db.close();
});
