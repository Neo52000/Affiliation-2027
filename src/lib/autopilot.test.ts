import registre from '../data/plateformes-agreees.json';
import { describe, it, expect, vi } from 'vitest';
import {
  controlerSource,
  dateRegistre,
  empreinte,
  lireAwin,
  lireGsc,
  genererRapport,
} from './autopilot-serveur';
import {
  lotSources,
  opportunites,
  type EtatAutopilot,
  type SourceVeille,
} from './autopilot-modele';
import { traiterAutopilot } from './autopilot-admin';
import { budgetMigration, planMigration, type EtatMigration } from './coach';
import partenaires from '../data/partenaires-radar.json';
import sources from '../data/veille-sources.json';
const now = new Date('2026-12-10T07:00:00Z'),
  env = () => undefined;
const source: SourceVeille = {
  id: 'test-tarifs',
  slug: 'test',
  nom: 'Test',
  categorie: 'tarifs',
  url: 'https://editeur.example/tarifs',
  date_reference: '2026-12-10',
};
const html = (s: string) =>
  new Response(
    '<html><main>Le tarif public de notre logiciel pour les entreprises est ' +
      s +
      '</main></html>',
  );
describe('veille', () => {
  it('contrôle toutes les sources en rotation', () => {
    const vus = new Set<string>();
    for (let i = 0; i < Math.ceil(sources.length / 6); i++) {
      const lot = lotSources(sources, new Date(now.valueOf() + i * 86400000));
      expect(lot.length).toBeLessThanOrEqual(6);
      for (const s of lot) vus.add(s.id);
    }
    expect(vus.size).toBe(sources.length);
  });
  it('détecte les modifications persistantes et ignore les scripts', async () => {
    const a = await controlerSource(
        source,
        undefined,
        now,
        vi.fn(async () => html('10 EUR')),
      ),
      b = await controlerSource(
        source,
        a,
        now,
        vi.fn(async () => html('20 EUR')),
      ),
      c = await controlerSource(
        source,
        b,
        now,
        vi.fn(async () => html('20 EUR')),
      );
    expect(a.etat).toBe('premier_controle');
    expect(b.etat).toBe('modifie');
    expect(c.etat).toBe('modifie');
    expect(c.empreinteReference).toBe(a.empreinteReference);
    expect(
      empreinte(
        '<script>random()</script><main>Texte du logiciel avec des informations utiles et précises.</main>',
      ),
    ).toBe(
      empreinte(
        '<script>other()</script><main>Texte du logiciel avec des informations utiles et précises.</main>',
      ),
    );
  });
  it('ne suit pas les redirections hors source', async () => {
    const f = vi.fn(
      async () => new Response(null, { status: 302, headers: { location: 'http://127.0.0.1/' } }),
    );
    expect((await controlerSource(source, undefined, now, f)).etat).toBe('indisponible');
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('reconnaît une date valide', () => {
    expect(dateRegistre('Publié le 30/07/2024, modifié le 10/12/2026')).toBe('2026-12-10');
    expect(dateRegistre('modifié le 31/02/2026')).toBeNull();
  });
  it('fonctionne sans identifiants', async () => {
    const date = registre.provenance.date_registre.split('-').reverse().join('/');
    const f = vi.fn(async () => html(`modifié le ${date}`));
    const r = await genererRapport(null, env, now, f);
    expect(r.sources).toHaveLength(6);
    expect(r.registre.etat).toBe('stable');
    expect(r.gsc.etat).toBe('non_configure');
    expect(r.awin.etat).toBe('non_configure');
    expect(f).toHaveBeenCalledTimes(7);
  });
});
describe('connecteurs', () => {
  it('aucun appel sans configuration', async () => {
    const f = vi.fn();
    expect((await lireAwin(env, now, f)).etat).toBe('non_configure');
    expect((await lireGsc(env, now, f)).etat).toBe('non_configure');
    expect(f).not.toHaveBeenCalled();
  });
  it('Awin agrège et ne retient aucune référence client', async () => {
    const f: typeof fetch = vi.fn(async (url) => {
      const u = new URL(String(url));
      return new Response(
        JSON.stringify(
          u.pathname.endsWith('/transactions/')
            ? [
                {
                  commissionStatus: 'approved',
                  commissionAmount: { amount: 12.5, currency: 'EUR' },
                  orderRef: 'prive-test',
                },
              ]
            : u.searchParams.get('relationship') === 'joined'
              ? [{ id: 1, name: 'Exemple' }]
              : [],
        ),
      );
    });
    const r = await lireAwin(
      (n) =>
        n === 'AUTOPILOT_AWIN_PUBLISHER_ID'
          ? '99'
          : n === 'AUTOPILOT_AWIN_TOKEN'
            ? 'secret'
            : undefined,
      now,
      f,
    );
    expect(r.etat).toBe('ok');
    expect(r.transactions).toEqual([
      { statut: 'approved', devise: 'EUR', nombre: 1, commission: 12.5 },
    ]);
    expect(JSON.stringify(r)).not.toContain('prive-test');
  });
  it('GSC filtre domaines et paramètres des pages', async () => {
    const f: typeof fetch = vi.fn(
      async (url) =>
        new Response(
          JSON.stringify(
            String(url).includes('oauth2.googleapis.com')
              ? { access_token: 'jeton' }
              : {
                  rows: [
                    {
                      keys: ['https://affiliation2027.netlify.app/logiciels/axonaut?private=abc'],
                      clicks: 2,
                      impressions: 200,
                      ctr: 0.01,
                      position: 8,
                    },
                    {
                      keys: ['https://autre.example/'],
                      clicks: 3,
                      impressions: 100,
                      ctr: 0.03,
                      position: 7,
                    },
                  ],
                },
          ),
        ),
    );
    const r = await lireGsc(
      (n) => (n === 'AUTOPILOT_GSC_PROPERTY' ? 'https://affiliation2027.netlify.app/' : 'exemple'),
      now,
      f,
    );
    expect(r.pages).toEqual([
      {
        page: 'https://affiliation2027.netlify.app/logiciels/axonaut',
        clics: 2,
        impressions: 200,
        ctr: 0.01,
        position: 8,
      },
    ]);
  });
});
describe('pilotage privé', () => {
  function deps() {
    const data = new Map<string, unknown>();
    return {
      data,
      magasin: {
        get: async (k: string) => data.get(k) ?? null,
        set: async (k: string, v: unknown) => data.set(k, v),
      },
      partenaires,
      verifierJeton: async (t: string) => t === 'github_pat_autorise',
      controler: vi.fn(async () =>
        genererRapport(
          null,
          env,
          now,
          vi.fn(async () => html('modifié le 10/12/2026')),
        ),
      ),
      maintenant: () => now,
    };
  }
  const req = (body?: unknown, token = 'github_pat_autorise') =>
    new Request('https://site.example/api/autopilot', {
      method: body ? 'POST' : 'GET',
      headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  it('ne divulgue pas de données sans autorisation', async () => {
    const r = await traiterAutopilot(req(undefined, 'github_pat_autre'), deps());
    expect(r.status).toBe(401);
    expect(await r.text()).not.toContain('partenaires');
    expect(r.headers.get('cache-control')).toContain('no-store');
  });
  it('enregistre un statut privé sans activer de lien', async () => {
    const d = deps();
    expect(
      (
        await traiterAutopilot(
          req({ mode: 'partenaire', slug: 'axonaut', statut: 'demande_envoyee' }),
          d,
        )
      ).status,
    ).toBe(200);
    const r = await traiterAutopilot(req(), d);
    expect(((await r.json()) as EtatAutopilot).suivi['axonaut']?.statut).toBe('demande_envoyee');
    expect(
      (await traiterAutopilot(req({ mode: 'partenaire', slug: 'inconnu', statut: 'accepte' }), d))
        .status,
    ).toBe(400);
  });
  it('limite le contrôle et remplace les relevés mensuels', async () => {
    const d = deps();
    await traiterAutopilot(req({ mode: 'controle' }), d);
    await traiterAutopilot(req({ mode: 'controle' }), d);
    expect(d.controler).toHaveBeenCalledTimes(1);
    const r = {
      mode: 'revenu',
      slug: 'axonaut',
      mois: '2026-12',
      valide: 300,
      paye: 100,
      attente: 200,
    };
    await traiterAutopilot(req(r), d);
    await traiterAutopilot(req({ ...r, valide: 350 }), d);
    const a = await traiterAutopilot(req(), d),
      e = (await a.json()) as EtatAutopilot;
    expect(e.revenus).toHaveLength(1);
    expect(e.revenus[0]?.valide).toBe(350);
    expect((await traiterAutopilot(req({ ...r, valide: -5 }), d)).status).toBe(400);
  });
  it('radar sans trafic inventé', () => {
    const a = opportunites({ partenaires, rapport: null, suivi: {}, revenus: [] });
    expect(
      a.some((x) => x.titre.includes('Axonaut') && x.detail.includes('Trafic non mesuré')),
    ).toBe(true);
    expect(a.some((x) => x.titre.includes('B2Brouter'))).toBe(true);
    expect(a.some((x) => x.titre === 'Partenaire : Dext')).toBe(false);
  });
});
describe('coach', () => {
  it('calcule le budget saisi, refuse valeurs invalides', () => {
    expect(budgetMigration(97, 2, 50, 20)).toBe(2398);
    expect(budgetMigration(10, 0, 0, 0)).toBeNull();
    expect(budgetMigration(-10, 1, 0, 0)).toBeNull();
  });
  it('liste les tâches restantes', () => {
    const e: EtatMigration = {
      plateforme: true,
      reception: false,
      donnees: false,
      emission: false,
      reporting: false,
      archive: false,
    };
    expect(planMigration(e).filter((x) => x.termine)).toHaveLength(1);
  });
});

describe('veille de documents officiels PDF', () => {
  const pdfSource: SourceVeille = {
    id: 'dgfip-test',
    slug: 'dgfip',
    categorie: 'reglementation',
    nom: 'Fiche officielle',
    url: 'https://www.impots.gouv.fr/fiche.pdf',
    date_reference: '2026-12-10',
  };
  it('compare des empreintes binaires et détecte la mise à jour', async () => {
    const now = new Date('2026-12-10T12:00:00Z');
    const doc = (texte: string) => async () =>
      new Response('%PDF-1.7\n' + texte.repeat(50), {
        headers: { 'content-type': 'application/pdf' },
      });
    const a = await controlerSource(pdfSource, undefined, now, doc('A'));
    expect(a.etat).toBe('premier_controle');
    expect(a.empreinteReference).toMatch(/^[a-f0-9]{64}$/);
    const b = await controlerSource(pdfSource, a, now, doc('A'));
    expect(b.etat).toBe('stable');
    const c = await controlerSource(pdfSource, a, now, doc('B'));
    expect(c.etat).toBe('modifie');
  });
  it('une page HTML ou un document excessif ne crée pas une fausse référence', async () => {
    const now = new Date('2026-12-10T12:00:00Z');
    const a = await controlerSource(
      pdfSource,
      undefined,
      now,
      async () => new Response('<html>Erreur temporaire de récupération du document</html>'),
    );
    expect(a.etat).toBe('indisponible');
    const b = await controlerSource(
      pdfSource,
      undefined,
      now,
      async () => new Response('%PDF-1.7\n' + 'x'.repeat(4_500_001)),
    );
    expect(b.etat).toBe('indisponible');
  });
});
