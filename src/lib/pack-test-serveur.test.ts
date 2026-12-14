import { it, expect, vi } from 'vitest';
import { packTest } from './pack-test-serveur';
const id = crypto.randomUUID();
const ref = 'cs_test_simulation';
const preuve = {
  id: ref,
  client_reference_id: id,
  livemode: false,
  mode: 'payment',
  payment_status: 'paid',
  status: 'complete',
  currency: 'eur',
  amount_total: 1990,
  metadata: { produit: 'pack-2027' },
};
const cle = 'sk_test_' + 'simulation';
it('refuse toute clé hors test', () => {
  expect(() => packTest('production', vi.fn())).toThrow();
});
it('fixe le tarif serveur et la clé de répétition', async () => {
  const api = vi
    .fn<typeof fetch>()
    .mockResolvedValue(
      Response.json({ id: ref, livemode: false, url: 'https://checkout.stripe.com/test' }),
    );
  await packTest(cle, api).ouvrir(id);
  const options = api.mock.calls[0]?.[1];
  expect(new Headers(options?.headers).get('Idempotency-Key')).toContain(id);
  expect(
    new URLSearchParams(String(options?.body)).get('line_items[0][price_data][unit_amount]'),
  ).toBe('1990');
});
it.each([
  { payment_status: 'unpaid' },
  { status: 'expired' },
  { livemode: true },
  { amount_total: 1 },
  { currency: 'usd' },
  { metadata: {} },
  { id: 'autre' },
  { client_reference_id: 'autre' },
])('bloque une preuve incompatible %j', async (delta) => {
  const livraison = vi.fn();
  expect(
    await packTest(cle, async () => Response.json({ ...preuve, ...delta })).livrer(
      id,
      ref,
      livraison,
    ),
  ).toBe(false);
  expect(livraison).not.toHaveBeenCalled();
});
it('respecte la réservation unique du consommateur', async () => {
  const pack = packTest(cle, async () => Response.json(preuve));
  const commandes = new Set<string>();
  const livrer = async (k: string) => {
    if (commandes.has(k)) return false;
    commandes.add(k);
    return true;
  };
  expect(await pack.livrer(id, ref, livrer)).toBe(true);
  expect(await pack.livrer(id, ref, livrer)).toBe(false);
});
it('ne livre rien en cas de panne', async () => {
  const livraison = vi.fn();
  await expect(
    packTest(cle, async () => new Response(null, { status: 503 })).livrer(id, ref, livraison),
  ).rejects.toThrow();
  expect(livraison).not.toHaveBeenCalled();
});
