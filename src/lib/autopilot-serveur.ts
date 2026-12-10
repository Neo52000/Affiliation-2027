import { createHash } from 'node:crypto';
import {
  lotSources,
  type AwinRapport,
  type GscRapport,
  type EtatSource,
  type RapportAutopilot,
  type SourceVeille,
} from './autopilot-modele.ts';
import registre from '../data/plateformes-agreees.json';
import sources from '../data/veille-sources.json';
export const SOURCES = sources as SourceVeille[];
const MAX = 1_500_000;
type Env = (nom: string) => string | undefined;
type Fetch = typeof fetch;
const timeout = () => AbortSignal.timeout(7000);
const jour = (d: Date) => d.toISOString().slice(0, 10),
  avant = (d: Date, j: number) => new Date(d.valueOf() - j * 86400000);
const obj = (v: unknown): Record<string, unknown> | null =>
  v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
async function texte(r: Response, max = MAX) {
  const reader = r.body?.getReader();
  if (!reader) throw new Error('corps vide');
  const dec = new TextDecoder();
  let n = 0,
    s = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return s + dec.decode();
      n += value.byteLength;
      if (n > max) throw new Error('volume excessif');
      s += dec.decode(value, { stream: true });
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}
/** A PDF is a byte document, not HTML. Reject non-PDF responses and bound the
 * download. A different hash is a review signal, not a legal interpretation. */
async function empreintePdf(r: Response, max = 4_500_000): Promise<string> {
  const reader = r.body?.getReader();
  if (!reader) throw new Error('corps PDF vide');
  const hash = createHash('sha256');
  let n = 0;
  const prefix: number[] = [];
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      n += value.byteLength;
      if (n > max) throw new Error('PDF trop volumineux');
      for (let i = 0; i < value.length && prefix.length < 5; i++) prefix.push(value[i]!);
      hash.update(value);
    }
    if (n < 40 || String.fromCharCode(...prefix) !== '%PDF-')
      throw new Error('document PDF invalide');
    return hash.digest('hex');
  } finally {
    await reader.cancel().catch(() => {});
  }
}
async function lirePublic(url: string, f: Fetch) {
  let cible = new URL(url);
  if (cible.protocol !== 'https:' || cible.username || cible.password)
    throw new Error('source refusée');
  const domaine = cible.hostname.replace(/^www\./, '');
  const pdf = cible.pathname.toLowerCase().endsWith('.pdf');
  const signal = timeout();
  for (let i = 0; i < 3; i++) {
    const r = await f(cible, {
      redirect: 'manual',
      signal,
      headers: {
        'user-agent': 'Efactureguide-Veille/1.0',
        accept: pdf ? 'application/pdf' : 'text/html,application/xhtml+xml',
      },
    });
    if (r.status >= 300 && r.status < 400) {
      const l = r.headers.get('location');
      await r.body?.cancel();
      if (!l) throw new Error('redirection');
      cible = new URL(l, cible);
      if (
        cible.protocol !== 'https:' ||
        cible.username ||
        cible.password ||
        cible.hostname.replace(/^www\./, '') !== domaine
      )
        throw new Error('hors domaine');
      continue;
    }
    if (!r.ok) {
      await r.body?.cancel();
      return { code: r.status, texte: '', empreinteDocument: null };
    }
    return pdf
      ? { code: r.status, texte: '', empreinteDocument: await empreintePdf(r) }
      : { code: r.status, texte: await texte(r), empreinteDocument: null };
  }
  throw new Error('redirections multiples');
}
export function empreinte(html: string): string {
  const t = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|svg|noscript|header|footer|nav)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (t.length < 40) throw new Error('contenu insuffisant');
  return createHash('sha256').update(t).digest('hex');
}
export function dateRegistre(html: string): string | null {
  const m = /modifié le\s+(\d{2})\/(\d{2})\/(\d{4})/i.exec(html);
  if (!m) return null;
  const date = `${m[3]}-${m[2]}-${m[1]}`,
    d = new Date(date + 'T00:00:00Z');
  return !Number.isNaN(d.valueOf()) && jour(d) === date ? date : null;
}
export async function controlerSource(
  s: SourceVeille,
  p: EtatSource | undefined,
  now: Date,
  f: Fetch = fetch,
): Promise<EtatSource> {
  // Une URL ou référence éditoriale nouvelle doit repartir d'une nouvelle empreinte.
  const ancien = p?.url === s.url ? p : undefined;
  const base = {
    ...s,
    controle: now.toISOString(),
    dernierSucces: ancien?.dernierSucces ?? null,
    empreinteReference: ancien?.empreinteReference ?? null,
    empreinteActuelle: ancien?.empreinteActuelle ?? null,
  };
  try {
    const r = await lirePublic(s.url, f);
    if (!r.texte && !r.empreinteDocument) return { ...base, etat: 'indisponible', code: r.code };
    const sha = r.empreinteDocument ?? empreinte(r.texte),
      ref = base.empreinteReference ?? sha;
    return {
      ...base,
      code: r.code,
      dernierSucces: now.toISOString(),
      empreinteReference: ref,
      empreinteActuelle: sha,
      etat:
        base.empreinteReference === null ? 'premier_controle' : sha === ref ? 'stable' : 'modifie',
    };
  } catch {
    return { ...base, etat: 'indisponible', code: null };
  }
}
const GSC_VIDE: GscRapport = { etat: 'non_configure', debut: null, fin: null, pages: [] };
const AWIN_VIDE: AwinRapport = {
  etat: 'non_configure',
  debut: null,
  fin: null,
  relations: [],
  transactions: [],
};
async function jsonApi(f: Fetch, url: string, init: RequestInit): Promise<unknown> {
  const r = await f(url, { ...init, redirect: 'error', signal: timeout() });
  if (!r.ok) {
    await r.body?.cancel();
    throw new Error('API indisponible');
  }
  return JSON.parse(await texte(r)) as unknown;
}
export async function lireGsc(env: Env, now: Date, f: Fetch = fetch): Promise<GscRapport> {
  const property = env('AUTOPILOT_GSC_PROPERTY'),
    client = env('AUTOPILOT_GSC_CLIENT_ID'),
    secret = env('AUTOPILOT_GSC_CLIENT_SECRET'),
    refresh = env('AUTOPILOT_GSC_REFRESH_TOKEN');
  if (!property || !client || !secret || !refresh) return GSC_VIDE;
  if (
    ![
      'https://affiliation2027.netlify.app/',
      'https://efactureguide.fr/',
      'sc-domain:efactureguide.fr',
    ].includes(property)
  )
    return { ...GSC_VIDE, etat: 'erreur' };
  const debut = jour(avant(now, 31)),
    fin = jour(avant(now, 3));
  try {
    const t = obj(
      await jsonApi(f, 'https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: client,
          client_secret: secret,
          refresh_token: refresh,
          grant_type: 'refresh_token',
        }),
      }),
    );
    if (typeof t?.['access_token'] !== 'string') throw new Error('auth');
    const b = obj(
      await jsonApi(
        f,
        'https://www.googleapis.com/webmasters/v3/sites/' +
          encodeURIComponent(property) +
          '/searchAnalytics/query',
        {
          method: 'POST',
          headers: {
            authorization: `Bearer ${t['access_token']}`,
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            startDate: debut,
            endDate: fin,
            dimensions: ['page'],
            rowLimit: 100,
            dataState: 'final',
          }),
        },
      ),
    );
    if (!b || ('rows' in b && !Array.isArray(b['rows']))) throw new Error('schema');
    const pages = (Array.isArray(b['rows']) ? b['rows'] : []).flatMap((v: unknown) => {
      const r = obj(v);
      if (!r || !Array.isArray(r['keys'])) return [];
      const page: unknown = r['keys'][0];
      const clics = r['clicks'],
        impressions = r['impressions'],
        ctr = r['ctr'],
        position = r['position'];
      if (
        typeof page !== 'string' ||
        !num(clics) ||
        !num(impressions) ||
        !num(ctr) ||
        !num(position)
      )
        return [];
      const u = new URL(page);
      if (
        u.protocol !== 'https:' ||
        !['affiliation2027.netlify.app', 'efactureguide.fr', 'www.efactureguide.fr'].includes(
          u.hostname,
        )
      )
        return [];
      return [{ page: u.origin + u.pathname, clics, impressions, ctr, position }];
    });
    return { etat: 'ok', debut, fin, pages };
  } catch {
    return { ...GSC_VIDE, etat: 'erreur', debut, fin };
  }
}
export async function lireAwin(env: Env, now: Date, f: Fetch = fetch): Promise<AwinRapport> {
  const id = env('AUTOPILOT_AWIN_PUBLISHER_ID'),
    token = env('AUTOPILOT_AWIN_TOKEN');
  if (!id || !token) return AWIN_VIDE;
  if (!/^\d{1,20}$/.test(id)) return { ...AWIN_VIDE, etat: 'erreur' };
  const debut = avant(now, 29).toISOString().slice(0, 19),
    fin = now.toISOString().slice(0, 19),
    base = `https://api.awin.com/publishers/${id}`,
    headers = { authorization: `Bearer ${token}`, accept: 'application/json' },
    rels = ['joined', 'pending', 'suspended', 'rejected'];
  try {
    const data = await Promise.all([
      ...rels.map((r) =>
        jsonApi(f, `${base}/programmes?countryCode=FR&relationship=${r}`, { headers }),
      ),
      jsonApi(
        f,
        `${base}/transactions/?` +
          new URLSearchParams({
            startDate: debut,
            endDate: fin,
            timezone: 'UTC',
            dateType: 'transaction',
            showBasketProducts: 'false',
          }),
        { headers },
      ),
    ]);
    if (!data.every(Array.isArray)) throw new Error('schema');
    const relations = rels.flatMap((relation, i) =>
      (data[i] as unknown[]).map((v) => {
        const o = obj(v);
        if (!o || !num(o['id']) || typeof o['name'] !== 'string') throw new Error('schema');
        return { id: o['id'], nom: o['name'].slice(0, 160), relation };
      }),
    );
    const total = new Map<string, AwinRapport['transactions'][number]>();
    for (const v of data[4] as unknown[]) {
      const r = obj(v),
        m = obj(r?.['commissionAmount']),
        statut = r?.['commissionStatus'];
      if (
        typeof statut !== 'string' ||
        !['pending', 'approved', 'declined', 'deleted'].includes(statut) ||
        !m ||
        !num(m['amount']) ||
        typeof m['currency'] !== 'string' ||
        !/^([A-Z]{3})$/.test(m['currency'])
      )
        throw new Error('schema transaction');
      const devise = m['currency'],
        cle = statut + '/' + devise,
        t = total.get(cle) ?? { statut, devise, nombre: 0, commission: 0 };
      t.nombre++;
      t.commission += m['amount'];
      total.set(cle, t);
    }
    return {
      etat: 'ok',
      debut,
      fin,
      relations,
      transactions: [...total.values()].map((t) => ({
        ...t,
        commission: Math.round(t.commission * 100) / 100,
      })),
    };
  } catch {
    return { ...AWIN_VIDE, etat: 'erreur', debut, fin };
  }
}
export async function genererRapport(
  prec: RapportAutopilot | null,
  env: Env,
  now = new Date(),
  f: Fetch = fetch,
): Promise<RapportAutopilot> {
  const anciens = new Map(prec?.sources.map((s) => [s.id, s]));
  const [observe, etats, gsc, awin] = await Promise.all([
    lirePublic(registre.provenance.source_officielle, f)
      .then((r) => dateRegistre(r.texte))
      .catch(() => null),
    Promise.all(lotSources(SOURCES, now).map((s) => controlerSource(s, anciens.get(s.id), now, f))),
    lireGsc(env, now, f),
    lireAwin(env, now, f),
  ]);
  for (const e of etats) anciens.set(e.id, e);
  const publie = registre.provenance.date_registre;
  return {
    version: 1,
    genere: now.toISOString(),
    registre: {
      publie,
      observe,
      definitives: registre.plateformes.filter((p) => p.statut === 'immatriculation_definitive')
        .length,
      attente: registre.plateformes.filter((p) => p.statut === 'dossier_en_attente').length,
      etat:
        !observe || observe < publie
          ? 'indisponible'
          : observe > publie
            ? 'a_actualiser'
            : 'stable',
    },
    sources: SOURCES.flatMap((s) => {
      const e = anciens.get(s.id);
      return e ? [e] : [];
    }),
    gsc,
    awin,
  };
}
