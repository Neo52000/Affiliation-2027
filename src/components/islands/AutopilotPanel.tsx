import { useEffect, useState } from 'preact/hooks';
import {
  opportunites,
  STATUTS_PARTENAIRE,
  type EtatAutopilot,
  type StatutPartenaire,
} from '../../lib/autopilot-modele';
import {
  syntheseParOutil,
  syntheseParEmplacement,
  syntheseParcours,
  syntheseQuiz,
  type TotalMesure,
} from '../../lib/mesure-client';
import { bilanAcquisitionCsv } from '../../lib/bilan-acquisition';
interface Props {
  jeton: string;
  mesure: TotalMesure[] | 'indisponible' | null;
  actifs: string[];
}
const connecteur = (s: string | undefined) =>
  s === 'ok'
    ? 'Connecté : relevé lu'
    : s === 'erreur'
      ? 'Erreur de lecture'
      : s === 'non_configure'
        ? 'Non configuré'
        : 'Non contrôlé';
const fmt = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const dateFr = (d: string | null) =>
  d ? new Date(d).toLocaleString('fr-FR', { timeZone: 'Europe/Paris' }) : 'Non contrôlé';
const labels = {
  stable: 'Stable',
  modifie: 'Changement détecté',
  premier_controle: 'Premier relevé',
  indisponible: 'Indisponible',
};
export default function AutopilotPanel({ jeton, mesure, actifs }: Props) {
  const [etat, setEtat] = useState<EtatAutopilot | null>(null),
    [erreur, setErreur] = useState(''),
    [occupe, setOccupe] = useState(false);
  const [onglet, setOnglet] = useState<'radar' | 'partenaires' | 'revenus' | 'seo' | 'veille'>(
    'radar',
  );
  const [projets, setProjets] = useState<Record<string, StatutPartenaire>>({});
  const [slug, setSlug] = useState('axonaut'),
    [mois, setMois] = useState(new Date().toISOString().slice(0, 7)),
    [valide, setValide] = useState(''),
    [paye, setPaye] = useState(''),
    [attente, setAttente] = useState('');
  const appeler = async (a?: Record<string, unknown>, signal?: AbortSignal) => {
    setOccupe(true);
    setErreur('');
    try {
      const r = await fetch('/api/autopilot', {
        method: a ? 'POST' : 'GET',
        headers: { authorization: `Bearer ${jeton}`, 'content-type': 'application/json' },
        ...(a ? { body: JSON.stringify(a) } : {}),
        ...(signal ? { signal } : {}),
      });
      if (!r.ok) throw new Error('Réponse indisponible (' + r.status + ')');
      setEtat((await r.json()) as EtatAutopilot);
    } catch (e) {
      if (!signal?.aborted) setErreur(e instanceof Error ? e.message : 'Pilotage indisponible');
    } finally {
      if (!signal?.aborted) setOccupe(false);
    }
  };
  useEffect(() => {
    const c = new AbortController();
    void appeler(undefined, c.signal);
    return () => c.abort();
  }, [jeton]);
  const rapport = etat?.rapport,
    stats = Array.isArray(mesure) ? syntheseParOutil(mesure) : [],
    quiz = Array.isArray(mesure) ? syntheseQuiz(mesure) : null,
    actions = etat ? opportunites(etat, stats, actifs) : [];
  const parcours = Array.isArray(mesure) ? syntheseParcours(mesure) : [];
  const exporterBilan = () => {
    if (!Array.isArray(mesure)) return;
    const date = new Date().toISOString().slice(0, 10);
    const url = URL.createObjectURL(
      new Blob([bilanAcquisitionCsv(mesure, date)], { type: 'text/csv;charset=utf-8' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = 'efactureguide-bilan-actions-' + date + '.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const count = (t: string) =>
    Array.isArray(mesure) ? mesure.filter((x) => x.type === t).reduce((n, x) => n + x.n, 0) : null;
  const r = etat?.revenus.filter((r) => r.mois === mois) ?? [],
    total = (cle: 'valide' | 'paye' | 'attente') => r.reduce((n, x) => n + x[cle], 0);
  const releve = (s: string, m: string) => {
    const x = etat?.revenus.find((x) => x.slug === s && x.mois === m);
    setValide(x ? String(x.valide) : '');
    setPaye(x ? String(x.paye) : '');
    setAttente(x ? String(x.attente) : '');
  };
  return (
    <section class="mt-8 rounded-lg border border-border p-4" aria-labelledby="autopilot-titre">
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p class="surtitre">Pilotage interne</p>
          <h3 id="autopilot-titre" class="text-2xl font-bold">
            EFACTUREGUIDE AUTOPILOT 2027
          </h3>
          <p class="text-sm text-ink-soft mt-1">
            Dernier contrôle : {dateFr(rapport?.genere ?? null)} · Veille quotidienne
          </p>
        </div>
        <button
          type="button"
          class="btn-ghost"
          disabled={occupe}
          onClick={() => void appeler({ mode: 'controle' })}
        >
          {occupe ? 'Chargement…' : 'Contrôler maintenant'}
        </button>
      </div>
      {erreur && (
        <p class="admin-erreurs mt-3 p-2" role="alert">
          {erreur}. Le site publié reste inchangé.
        </p>
      )}
      {!etat && !erreur && <p class="mt-3">Chargement du pilotage…</p>}
      {etat && (
        <>
          <div class="mt-4 grid gap-3 grid-cols-2 lg:grid-cols-4">
            <div class="rounded border border-border p-3">
              <p class="text-xs">Plateformes définitives</p>
              <p class="text-2xl font-bold">{rapport?.registre.definitives ?? '—'}</p>
              <p class="text-xs">
                {rapport ? (rapport.registre.attente || '—') + ' en attente' : 'Contrôle attendu'}
              </p>
            </div>
            <div class="rounded border border-border p-3">
              <p class="text-xs">Logiciels documentés</p>
              <p class="text-2xl font-bold">{etat.partenaires.length}</p>
              <p class="text-xs">{actifs.length} liens actifs</p>
            </div>
            <div class="rounded border border-border p-3">
              <p class="text-xs">Alertes sources</p>
              <p class="text-2xl font-bold">
                {rapport
                  ? rapport.sources.filter((s) => s.etat === 'modifie' || s.etat === 'indisponible')
                      .length
                  : '—'}
              </p>
              <p class="text-xs">{rapport?.sources.length ?? 0} contrôlées</p>
            </div>
            <div class="rounded border border-border p-3">
              <p class="text-xs">Clics éditeurs · 30 j</p>
              <p class="text-2xl font-bold">
                {Array.isArray(mesure) ? stats.reduce((n, x) => n + x.clics, 0) : '—'}
              </p>
              <p class="text-xs">Pas des conversions</p>
            </div>
          </div>
          <div class="mt-5 flex flex-wrap gap-2" aria-label="Vues du pilotage">
            {(
              [
                ['radar', 'Opportunités'],
                ['partenaires', 'Partenaires'],
                ['revenus', 'Revenus'],
                ['seo', 'SEO / GEO'],
                ['veille', 'Watchtower'],
              ] as const
            ).map(([id, n]) => (
              <button
                type="button"
                key={id}
                aria-pressed={onglet === id}
                class={onglet === id ? 'btn-cta' : 'btn-ghost'}
                onClick={() => setOnglet(id)}
              >
                {n}
              </button>
            ))}
          </div>
          {onglet === 'radar' && (
            <div class="mt-5">
              <h4 class="text-lg font-bold">Opportunity Radar · Plan d’action</h4>
              {actions.length === 0 ? (
                <p>Aucune action détectée sur les sources contrôlées.</p>
              ) : (
                <ul class="liste-filets mt-2">
                  {actions.slice(0, 16).map((a, i) => (
                    <li key={i}>
                      <p class="font-semibold">
                        {a.niveau === 'prioritaire' ? 'Priorité · ' : ''}
                        {a.titre}
                      </p>
                      <p class="mt-1 text-sm">{a.detail}</p>
                      {a.lien && (
                        <a class="text-sm" href={a.lien} target="_blank" rel="noopener noreferrer">
                          Ouvrir la source
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              <p class="text-xs text-ink-soft mt-3">
                Aucune candidature ni dépense automatique. Les tarifs et le droit sont relus avant
                publication.
              </p>
            </div>
          )}
          {onglet === 'partenaires' && (
            <div class="mt-5">
              <h4 class="text-lg font-bold">Affiliate Scanner & Partner Manager</h4>
              <p class="text-sm mt-2">
                Priorité aux accords directs. Un programme recensé n’est pas un accord. Le statut
                privé n’active aucun lien affilié.
              </p>
              <ul class="liste-filets mt-3">
                {[...etat.partenaires]
                  .sort(
                    (a, b) =>
                      Number(b.priorite === 'direct') - Number(a.priorite === 'direct') ||
                      a.nom.localeCompare(b.nom, 'fr'),
                  )
                  .map((p) => {
                    const statut =
                      projets[p.slug] ??
                      etat.suivi[p.slug]?.statut ??
                      (p.url ? 'a_candidater' : 'a_etudier');
                    return (
                      <li key={p.slug} class="py-3">
                        <p class="font-bold">
                          {p.nom} · {p.programme}
                          {actifs.includes(p.slug) && ' · Lien actif'}
                        </p>
                        <p class="mt-1 text-sm">{p.condition}</p>
                        {p.url && (
                          <a class="text-sm" href={p.url} target="_blank" rel="noopener noreferrer">
                            Source du programme
                          </a>
                        )}
                        <div class="flex flex-wrap items-end gap-2 mt-2">
                          <label class="text-xs">
                            Suivi privé
                            <select
                              class="champ block mt-1"
                              value={statut}
                              onChange={(e) => {
                                const v = e.currentTarget.value as StatutPartenaire;
                                setProjets((old) => ({ ...old, [p.slug]: v }));
                              }}
                            >
                              {Object.entries(STATUTS_PARTENAIRE).map(([s, l]) => (
                                <option value={s}>{l}</option>
                              ))}
                            </select>
                          </label>
                          <button
                            type="button"
                            class="btn-ghost"
                            disabled={occupe}
                            onClick={() =>
                              void appeler({ mode: 'partenaire', slug: p.slug, statut })
                            }
                          >
                            Enregistrer {p.nom}
                          </button>
                        </div>
                        {etat.suivi[p.slug] && (
                          <p class="text-xs mt-1 text-ink-soft">
                            Actualisé le {dateFr(etat.suivi[p.slug]!.date)}
                          </p>
                        )}
                      </li>
                    );
                  })}
              </ul>
              <h4 class="font-bold mt-6">Awin (lecture seule, optionnel)</h4>
              <p class="text-sm">{connecteur(rapport?.awin.etat)}</p>
              {rapport?.awin.etat === 'ok' && (
                <ul class="liste-filets mt-2">
                  {rapport.awin.relations.map((x) => (
                    <li key={x.id + '-' + x.relation}>
                      {x.nom} — {x.relation}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {onglet === 'revenus' && (
            <div class="mt-5">
              <h4 class="text-lg font-bold">Revenue Tracker</h4>
              <p class="text-sm mt-2">
                Relevés mensuels constatés : commissions validées, paiements et attente restent
                séparés. Les clics ne sont pas des ventes. Ne pas ajouter les données Awin une
                seconde fois.
              </p>
              <form
                class="mt-4 grid gap-3 sm:grid-cols-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  void appeler({
                    mode: 'revenu',
                    slug,
                    mois,
                    valide: Number(valide),
                    paye: Number(paye),
                    attente: Number(attente),
                  });
                }}
              >
                <label>
                  Mois
                  <input
                    class="champ w-full mt-1"
                    type="month"
                    required
                    max={new Date().toISOString().slice(0, 7)}
                    value={mois}
                    onChange={(e) => {
                      setMois(e.currentTarget.value);
                      releve(slug, e.currentTarget.value);
                    }}
                  />
                </label>
                <label>
                  Programme
                  <select
                    class="champ w-full mt-1"
                    value={slug}
                    onChange={(e) => {
                      setSlug(e.currentTarget.value);
                      releve(e.currentTarget.value, mois);
                    }}
                  >
                    {etat.partenaires.map((p) => (
                      <option value={p.slug}>{p.nom}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Commissions validées (€)
                  <input
                    class="champ w-full mt-1"
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={valide}
                    onInput={(e) => setValide(e.currentTarget.value)}
                  />
                </label>
                <label>
                  Encaissements constatés (€)
                  <input
                    class="champ w-full mt-1"
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={paye}
                    onInput={(e) => setPaye(e.currentTarget.value)}
                  />
                </label>
                <label>
                  Commissions en attente (€)
                  <input
                    class="champ w-full mt-1"
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={attente}
                    onInput={(e) => setAttente(e.currentTarget.value)}
                  />
                </label>
                <div class="flex items-end">
                  <button class="btn-cta" type="submit" disabled={occupe}>
                    Enregistrer le relevé mensuel
                  </button>
                </div>
              </form>
              {r.length === 0 ? (
                <p class="mt-3">
                  Aucun relevé déclaré pour ce mois. Revenu inconnu, pas zéro supposé.
                </p>
              ) : (
                <>
                  <div class="mt-4 grid gap-2 sm:grid-cols-3">
                    {(['valide', 'paye', 'attente'] as const).map((k, i) => (
                      <div class="rounded border border-border p-3">
                        <p class="text-xs">{['Validées', 'Encaissées', 'En attente'][i]}</p>
                        <strong class="text-xl">{fmt.format(total(k))}</strong>
                      </div>
                    ))}
                  </div>
                  <ul class="liste-filets text-sm mt-3">
                    {r.map((x) => (
                      <li key={x.slug}>
                        {etat.partenaires.find((p) => p.slug === x.slug)?.nom} :{' '}
                        {fmt.format(x.valide)} validées · {fmt.format(x.paye)} encaissées ·{' '}
                        {fmt.format(x.attente)} en attente
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <h4 class="font-bold mt-5">Relevé automatique Awin (période glissante)</h4>
              <p class="mt-2 text-sm">
                {connecteur(rapport?.awin.etat)}
                {rapport?.awin.etat === 'ok' && ` · ${rapport.awin.debut} — ${rapport.awin.fin}`}
              </p>
              {rapport?.awin.etat === 'ok' && (
                <ul class="liste-filets mt-2 text-sm">
                  {rapport.awin.transactions.map((t) => (
                    <li key={t.statut + t.devise}>
                      {t.nombre} transactions {t.statut} · {t.commission.toFixed(2)} {t.devise}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {onglet === 'seo' && (
            <div class="mt-5">
              <h4 class="text-lg font-bold">SEO & GEO Engine · Content Intelligence</h4>
              <p class="text-sm mt-2">
                Search Console : {connecteur(rapport?.gsc.etat)}. Pas d’estimation en l’absence de
                données.
              </p>
              {rapport?.gsc.etat === 'ok' && (
                <>
                  <p class="text-xs">
                    {rapport.gsc.debut} — {rapport.gsc.fin} ; 100 pages au plus.
                  </p>
                  <div class="table-scroll mt-3">
                    <table class="w-full text-sm">
                      <thead>
                        <tr>
                          <th>Page</th>
                          <th>Clics</th>
                          <th>Impr.</th>
                          <th>CTR</th>
                          <th>Pos.</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rapport.gsc.pages.slice(0, 20).map((p) => (
                          <tr>
                            <td>
                              <a href={p.page} target="_blank" rel="noopener noreferrer">
                                {new URL(p.page).pathname}
                              </a>
                            </td>
                            <td>{p.clics}</td>
                            <td>{p.impressions}</td>
                            <td>{(p.ctr * 100).toFixed(1)} %</td>
                            <td>{p.position.toFixed(1)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
              <h4 class="font-bold mt-6">Conversion Engine · 30 jours</h4>
              {quiz ? (
                <ul class="liste-filets text-sm mt-2">
                  <li>
                    Quiz : {quiz.commences} commencés, {quiz.termines} terminés.
                  </li>
                  <li>
                    Coach : {count('coach_commence')} commencés, {count('coach_termine')} terminés.
                  </li>
                  <li>Plans téléchargés : {count('kit_telecharge')}.</li>
                  <li>Comparaisons personnalisées lancées : {count('comparaison_lancee')}.</li>
                  <li>Analyses de flux lancées : {count('flux_analyse')}.</li>
                  <li>Actions éditoriales : {count('clic_parcours')} clic(s).</li>
                </ul>
              ) : (
                <p class="text-sm">Mesure indisponible.</p>
              )}
              {Array.isArray(mesure) && (
                <div class="mt-4">
                  <h4 class="font-bold">Clics éditeur par emplacement</h4>
                  {syntheseParEmplacement(mesure).length ? (
                    <ul class="liste-filets text-sm mt-2">
                      {syntheseParEmplacement(mesure).map((l) => (
                        <li key={l.emplacement}>
                          {l.emplacement} : {l.clics} clic(s).
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p class="text-sm mt-2">Aucun clic éditeur enregistré dans cette fenêtre.</p>
                  )}
                  <p class="text-xs text-ink-soft mt-2">
                    Événements agrégés, pas des visiteurs uniques, des ventes ou un taux de
                    conversion.
                  </p>
                </div>
              )}
              {Array.isArray(mesure) && (
                <div class="mt-4">
                  <h4 class="font-bold">Traffic Engine : actions éditoriales</h4>
                  {parcours.length ? (
                    <div
                      class="table-scroll mt-3"
                      role="region"
                      aria-label="Actions éditoriales"
                      tabindex={0}
                    >
                      <table class="w-full text-sm table-chiffres">
                        <thead>
                          <tr>
                            <th scope="col" class="p-2">
                              Origine du bouton
                            </th>
                            <th scope="col" class="p-2">
                              Action
                            </th>
                            <th scope="col" class="p-2 nombre">
                              Clics
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {parcours.map((p) => (
                            <tr key={p.id}>
                              <td class="p-2">{p.origine}</td>
                              <td class="p-2">{p.action}</td>
                              <td class="p-2 nombre">{p.clics}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p class="text-sm mt-2">
                      Aucune action éditoriale enregistrée dans cette fenêtre.
                    </p>
                  )}
                  <p class="text-xs text-ink-soft mt-3">
                    Le code du bouton ne représente ni une source de trafic externe, ni un
                    historique de visites. Le bilan ne revendique pas de conversions ni de revenus.
                  </p>
                  <button class="btn-ghost mt-3" type="button" onClick={exporterBilan}>
                    Télécharger le bilan des actions (CSV)
                  </button>
                </div>
              )}
              <p class="mt-4 text-sm">
                Priorités : impressions élevées et CTR faible si GSC reliée, relecture des sources,
                réponses utiles et maillage. Les contenus sont publiés après vérifications.
              </p>
              <p class="mt-3">
                <a href="/logiciels">Catalogue</a> · <a href="/outils/coach">Diagnostic</a> ·{' '}
                <a href="/llms.txt">Index assistants</a> ·{' '}
                <a
                  href="https://github.com/Neo52000/Affiliation-2027/actions"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Contrôles GitHub
                </a>
              </p>
            </div>
          )}
          {onglet === 'veille' && (
            <div class="mt-5">
              <h4 class="text-lg font-bold">Watchtower · Agréments, tarifs, programmes</h4>
              <p class="text-sm mt-2">
                Le registre et six sources tournantes sont interrogés chaque jour. Une empreinte
                modifiée invite à relire ; elle ne prouve pas une modification tarifaire.
              </p>
              {rapport ? (
                <>
                  <p class="mt-2 text-sm">
                    Registre publié : {rapport.registre.publie}, observé :{' '}
                    {rapport.registre.observe ?? 'non lisible'} —{' '}
                    {rapport.registre.etat === 'stable'
                      ? 'À jour'
                      : rapport.registre.etat === 'a_actualiser'
                        ? 'Actualisation à contrôler'
                        : 'Source indisponible'}
                    .
                  </p>
                  <ul class="liste-filets mt-3">
                    {rapport.sources.map((s) => (
                      <li key={s.id}>
                        <p class="font-semibold">
                          {s.nom} — {labels[s.etat]}
                        </p>
                        <p class="text-xs">
                          Contrôle : {dateFr(s.controle)} · Dernier succès :{' '}
                          {dateFr(s.dernierSucces)}
                          {s.code ? ` · HTTP ${s.code}` : ''}
                        </p>
                        <a class="text-sm" href={s.url} target="_blank" rel="noopener noreferrer">
                          Ouvrir la source
                        </a>
                        {s.etat === 'modifie' && s.empreinteActuelle && (
                          <button
                            class="btn-ghost ml-2 mt-2"
                            type="button"
                            disabled={occupe}
                            onClick={() =>
                              void appeler({
                                mode: 'source_verifiee',
                                id: s.id,
                                empreinte: s.empreinteActuelle,
                              })
                            }
                          >
                            J’ai relu cette source
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p class="mt-3">
                  Aucun rapport enregistré. Lancez le premier contrôle ou attendez le passage
                  planifié.
                </p>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
