// Banc de test local uniquement. Aucune route publique, aucun stockage Netlify.
import { DatabaseSync } from 'node:sqlite';
import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { z } from 'astro/zod';
import { packTest } from './pack-test-serveur';

const empreinte = (jeton: string) => createHash('sha256').update(jeton).digest('hex');
const evenement = z.object({
  livemode: z.literal(false),
  type: z.enum(['checkout.session.completed', 'checkout.session.async_payment_succeeded']),
  data: z.object({ object: z.object({ id: z.string(), client_reference_id: z.uuid() }) }),
});

export function livraisonLocale(
  db: DatabaseSync,
  cle: string,
  secret: string,
  transport: typeof fetch,
) {
  if (secret.length < 32) throw new Error('Secret de test manquant');
  const stripe = packTest(cle, transport);
  db.exec(
    'CREATE TABLE IF NOT EXISTS commandes_test (id TEXT PRIMARY KEY, session TEXT UNIQUE NOT NULL, empreinte TEXT UNIQUE NOT NULL, document TEXT NOT NULL, expiration INTEGER NOT NULL, payee INTEGER NOT NULL DEFAULT 0)',
  );
  const purger = () => db.prepare('DELETE FROM commandes_test WHERE expiration<=?').run(Date.now());
  return {
    purger,
    // Le contenu doit provenir exclusivement du générateur serveur.
    async commander(document: string) {
      if (!document.trim() || Buffer.byteLength(document) > 500000)
        throw new Error('Dossier invalide');
      purger();
      const id = randomUUID();
      const jeton = randomBytes(32).toString('hex');
      const { session, url } = await stripe.ouvrir(id);
      db.prepare(
        'INSERT INTO commandes_test(id,session,empreinte,document,expiration) VALUES(?,?,?,?,?)',
      ).run(id, session, empreinte(jeton), document, Date.now() + 86400000);
      return { url, jeton };
    },
    async notifier(brut: Uint8Array, signature: string) {
      if (brut.length > 262144 || signature.length > 4096) return false;
      const champs = signature.split(',').map((s) => s.trim());
      const t = champs.find((s) => /^t=\d{10}$/.test(s))?.slice(2);
      if (!t || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
      const mac = createHmac('sha256', secret)
        .update(t + '.')
        .update(brut)
        .digest();
      if (
        !champs.some(
          (s) =>
            /^v1=[a-f0-9]{64}$/.test(s) && timingSafeEqual(mac, Buffer.from(s.slice(3), 'hex')),
        )
      )
        return false;
      let objet: unknown;
      try {
        objet = JSON.parse(new TextDecoder().decode(brut));
      } catch {
        return false;
      }
      const e = evenement.safeParse(objet);
      if (!e.success) return false;
      const { id: session, client_reference_id: id } = e.data.data.object;
      purger();
      const ligne = db
        .prepare('SELECT payee FROM commandes_test WHERE id=? AND session=?')
        .get(id, session);
      if (!ligne) return false;
      if (ligne.payee === 1) return true;
      return stripe.livrer(id, session, async () => {
        const r = db
          .prepare(
            'UPDATE commandes_test SET payee=1 WHERE id=? AND session=? AND payee=0 AND expiration>?',
          )
          .run(id, session, Date.now());
        return (
          r.changes === 1 ||
          !!db
            .prepare('SELECT 1 FROM commandes_test WHERE id=? AND payee=1 AND expiration>?')
            .get(id, Date.now())
        );
      });
    },
    telecharger(jeton: string) {
      purger();
      const ligne = db
        .prepare(
          'SELECT document FROM commandes_test WHERE empreinte=? AND payee=1 AND expiration>?',
        )
        .get(empreinte(jeton), Date.now());
      return new Response(ligne ? String(ligne.document) : null, {
        status: ligne ? 200 : 404,
        headers: {
          'Cache-Control': 'no-store',
          'Content-Disposition': 'attachment; filename="Efactureguide-2027.html"',
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Security-Policy': "default-src 'none'; sandbox",
          'X-Content-Type-Options': 'nosniff',
        },
      });
    },
  };
}
