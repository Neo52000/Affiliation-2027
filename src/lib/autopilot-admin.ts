import {
  estStatutPartenaire,
  MOIS,
  type EtatAutopilot,
  type RapportAutopilot,
  type Partenaire,
  type RevenuManuel,
  type SuiviPartenaire,
} from './autopilot-modele.ts';
interface Magasin {
  get(cle: string): Promise<unknown>;
  set(cle: string, valeur: unknown): Promise<unknown>;
}
interface Dependances {
  magasin: Magasin;
  partenaires: Partenaire[];
  verifierJeton: (jeton: string) => Promise<boolean>;
  controler: (rapport: RapportAutopilot | null) => Promise<RapportAutopilot>;
  maintenant?: () => Date;
}
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
      'x-robots-tag': 'noindex',
    },
  });
const record = (v: unknown): Record<string, unknown> | null =>
  v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
const montant = (v: unknown): v is number =>
  typeof v === 'number' &&
  Number.isFinite(v) &&
  v >= 0 &&
  v <= 100000000 &&
  Math.abs(v * 100 - Math.round(v * 100)) < 0.001;
async function etat(d: Dependances): Promise<EtatAutopilot> {
  const [rapport, suivi, revenus] = await Promise.all([
    d.magasin.get('rapport'),
    d.magasin.get('suivi'),
    d.magasin.get('revenus'),
  ]);
  return {
    rapport: rapport as RapportAutopilot | null,
    partenaires: d.partenaires,
    suivi: (suivi ?? {}) as Record<string, SuiviPartenaire>,
    revenus: (revenus ?? []) as RevenuManuel[],
  };
}
export async function traiterAutopilot(req: Request, d: Dependances): Promise<Response> {
  if (req.method !== 'GET' && req.method !== 'POST')
    return json(405, { message: 'Méthode non autorisée' });
  const origin = req.headers.get('origin');
  if (origin !== null && origin !== new URL(req.url).origin)
    return json(403, { message: 'Origine refusée' });
  const token = /^Bearer (github_pat_[A-Za-z0-9_]+)$/.exec(
    req.headers.get('authorization') ?? '',
  )?.[1];
  if (!token) return json(401, { message: 'Authentification requise' });
  try {
    if (!(await d.verifierJeton(token))) return json(401, { message: 'Jeton refusé' });
  } catch {
    return json(503, { message: 'Autorisation indisponible' });
  }
  try {
    const actuel = await etat(d);
    if (req.method === 'GET') return json(200, actuel);
    if (Number(req.headers.get('content-length') ?? 0) > 2000)
      return json(413, { message: 'Requête trop volumineuse' });
    const text = await req.text();
    if (text.length > 2000) return json(413, { message: 'Requête trop volumineuse' });
    let b: Record<string, unknown> | null;
    try {
      b = record(JSON.parse(text));
    } catch {
      return json(400, { message: 'JSON invalide' });
    }
    if (!b) return json(400, { message: 'Données invalides' });
    const now = (d.maintenant ?? (() => new Date()))(),
      date = now.toISOString();
    if (b['mode'] === 'controle') {
      if (Object.keys(b).length !== 1) return json(400, { message: 'Données invalides' });
      if (actuel.rapport && now.valueOf() - Date.parse(actuel.rapport.genere) < 3600000)
        return json(200, actuel);
      await d.magasin.set('rapport', await d.controler(actuel.rapport));
    } else if (b['mode'] === 'source_verifiee') {
      const id = b['id'],
        hash = b['empreinte'];
      if (typeof id !== 'string' || typeof hash !== 'string' || Object.keys(b).length !== 3)
        return json(400, { message: 'Données invalides' });
      const s = actuel.rapport?.sources.find((s) => s.id === id);
      if (!s || s.etat !== 'modifie' || s.empreinteActuelle !== hash || !actuel.rapport)
        return json(409, { message: 'Source modifiée depuis la lecture' });
      s.empreinteReference = hash;
      s.etat = 'stable';
      await d.magasin.set('rapport', actuel.rapport);
    } else {
      const slug = b['slug'];
      if (typeof slug !== 'string' || !d.partenaires.some((p) => p.slug === slug))
        return json(400, { message: 'Logiciel inconnu' });
      if (b['mode'] === 'partenaire') {
        if (!estStatutPartenaire(b['statut']) || Object.keys(b).length !== 3)
          return json(400, { message: 'Statut invalide' });
        await d.magasin.set('suivi', { ...actuel.suivi, [slug]: { statut: b['statut'], date } });
      } else if (b['mode'] === 'revenu') {
        const mois = b['mois'],
          valide = b['valide'],
          paye = b['paye'],
          attente = b['attente'];
        if (
          typeof mois !== 'string' ||
          !MOIS.test(mois) ||
          mois > date.slice(0, 7) ||
          !montant(valide) ||
          !montant(paye) ||
          !montant(attente) ||
          Object.keys(b).length !== 6
        )
          return json(400, { message: 'Relevé invalide' });
        const autres = actuel.revenus.filter((r) => !(r.slug === slug && r.mois === mois));
        if (autres.length >= 1000) return json(409, { message: 'Capacité atteinte' });
        await d.magasin.set('revenus', [...autres, { slug, mois, valide, paye, attente, date }]);
      } else return json(400, { message: 'Action inconnue' });
    }
    return json(200, await etat(d));
  } catch {
    return json(503, { message: 'Pilotage temporairement indisponible' });
  }
}
