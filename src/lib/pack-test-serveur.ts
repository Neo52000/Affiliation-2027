// Adaptateur serveur uniquement. Aucune route publique et aucune clé de production.
import { z } from 'astro/zod';
const commande = z.string().uuid();
const session = z.string().regex(/^cs_test_[a-zA-Z0-9]+$/);
const produit = 'pack-2027';
const montant = 1990;

export function packTest(cle: string, transport: typeof fetch) {
  if (!cle.startsWith('sk_test_') || cle.length <= 8) throw new Error('Mode test uniquement');
  async function appel(path: string, body?: URLSearchParams, id?: string): Promise<unknown> {
    const r = await transport('https://api.stripe.com/v1/checkout/sessions' + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: 'Bearer ' + cle,
        ...(id ? { 'Idempotency-Key': produit + '-' + id } : {}),
      },
      ...(body ? { body } : {}),
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) throw new Error('Vérification Stripe indisponible');
    return r.json();
  }
  return {
    async ouvrir(id: string) {
      commande.parse(id);
      const retour = 'http://localhost:8888/outils/quiz';
      const body = new URLSearchParams({
        mode: 'payment',
        success_url: retour + '#retour-test',
        cancel_url: retour + '#annulation-test',
        client_reference_id: id,
        'metadata[produit]': produit,
        'line_items[0][price_data][currency]': 'eur',
        'line_items[0][price_data][product_data][name]':
          'Pack Facturation Électronique 2027 · Test',
        'line_items[0][price_data][unit_amount]': String(montant),
        'line_items[0][quantity]': '1',
      });
      const s = z
        .object({ id: session, livemode: z.literal(false), url: z.string().url() })
        .parse(await appel('', body, id));
      if (new URL(s.url).origin !== 'https://checkout.stripe.com')
        throw new Error('Destination inattendue');
      return { session: s.id, url: s.url };
    },
    // Association commande/session fournie par le stockage serveur, jamais par le navigateur.
    // Le consommateur doit réserver atomiquement la livraison par identifiant de commande.
    async livrer(
      id: string,
      reference: string,
      reserverEtLivrer: (id: string) => Promise<boolean>,
    ) {
      commande.parse(id);
      session.parse(reference);
      const preuve = z.object({
        id: z.literal(reference),
        client_reference_id: z.literal(id),
        livemode: z.literal(false),
        mode: z.literal('payment'),
        payment_status: z.literal('paid'),
        status: z.literal('complete'),
        currency: z.literal('eur'),
        amount_total: z.literal(montant),
        metadata: z.object({ produit: z.literal(produit) }),
      });
      if (!preuve.safeParse(await appel('/' + reference)).success) return false;
      return reserverEtLivrer(id);
    },
  };
}
