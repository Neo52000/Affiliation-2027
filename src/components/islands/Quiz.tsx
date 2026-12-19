import { useEffect, useRef, useState } from 'preact/hooks';
import {
  LIBELLES_FONCTIONS,
  outilRetenu,
  recommander,
  trouverMetier,
  type FonctionCle,
  type OutilFacts,
  type QuizReponses,
  type QuizResultat,
  type Recommandation,
} from '../../lib/quiz';
import { affiliateLink } from '../../lib/affiliate';
import { lienComparateur } from '../../lib/comparateur';
import { envoyerMesure } from '../../lib/mesure-client';
import { de, typographier } from '../../lib/typographie';

interface MetierOption {
  nom: string;
  slug: string;
}

interface Props {
  pack?: boolean;
  metiers: MetierOption[];
  outils: (OutilFacts & { urlOfficielle: string; libelleTest: string })[];
  recosParMetier: Record<string, string[]>;
}

function LivraisonDemo() {
  const [livre, setLivre] = useState(false);
  const telecharger = () => {
    const dossier = document.getElementById('dossier');
    if (!dossier) return;
    const doc = document.implementation.createHTMLDocument('Mon plan de transition 2027');
    doc.documentElement.lang = 'fr';
    const meta = doc.createElement('meta');
    meta.setAttribute('charset', 'utf-8');
    doc.head.prepend(meta);
    const viewport = doc.createElement('meta');
    viewport.name = 'viewport';
    viewport.content = 'width=device-width, initial-scale=1';
    doc.head.append(viewport);
    const style = doc.createElement('style');
    style.textContent =
      'body{max-width:44rem;margin:auto;padding:5%;font:16px/1.5 system-ui;color:#172f39;overflow-wrap:anywhere}h2{border-top:2px solid #197365;padding-top:1rem;color:#176455}h1,h2,h3{break-after:avoid}a{color:#176455}p{margin:.5rem 0}@media print{body{font-size:10pt;padding:0}}';
    doc.head.append(style);
    for (const source of dossier.querySelectorAll('h3,h4,p,strong,a')) {
      const tag = source.tagName.toLowerCase();
      const element = doc.createElement(
        ({ h3: 'h1', h4: 'h2', strong: 'h3' } as Record<string, string>)[tag] ?? tag,
      );
      element.textContent = source.textContent;
      if (source instanceof HTMLAnchorElement) element.setAttribute('href', source.href);
      doc.body.append(element);
    }
    const url = URL.createObjectURL(
      new Blob(['<!doctype html>', doc.documentElement.outerHTML], {
        type: 'text/html;charset=utf-8',
      }),
    );
    const lien = document.createElement('a');
    lien.href = url;
    lien.download = 'Efactureguide-2027.html';
    lien.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    setLivre(true);
  };
  return (
    <div class="mt-4">
      <p class="font-semibold">Simulation de commande · 1 dossier · 0 € à payer</p>
      <p>Le fichier HTML se consulte hors connexion. Aucun débit, aucun envoi par courriel.</p>
      <button type="button" class="btn-ghost mt-3" onClick={telecharger}>
        {livre ? 'Télécharger à nouveau' : 'Simuler la commande et télécharger'}
      </button>
      <p role="status">
        {livre
          ? 'Téléchargement demandé. Ouvrez Efactureguide-2027.html dans votre navigateur.'
          : ''}
      </p>
    </div>
  );
}

export default function Quiz({ pack, metiers, outils, recosParMetier }: Props) {
  const [metierSaisi, setMetierSaisi] = useState('');
  const [statut, setStatut] = useState<QuizReponses['statut'] | ''>('');
  const [volume, setVolume] = useState<QuizReponses['facturesParMois']>('moins-10');
  const [comptePro, setComptePro] = useState(false);
  const [expert, setExpert] = useState(false);
  const [indispensables, setIndispensables] = useState<FonctionCle[]>([]);
  const [resultat, setResultat] = useState<QuizResultat | null>(null);
  const [reponsesAjustees, setReponsesAjustees] = useState<string[]>([]);
  const ajuster = (champ: string) =>
    setReponsesAjustees((champs) => (champs.includes(champ) ? champs : [...champs, champ]));
  const nbPersonnalisees =
    Number(Boolean(metierSaisi.trim())) + Number(Boolean(statut)) + reponsesAjustees.length;
  // Saisie de métier non reconnue au moment du calcul (message dans le résultat).
  const [metierInconnu, setMetierInconnu] = useState<string | null>(null);
  const [etape, setEtape] = useState(1);
  const [mode, setMode] = useState<'auto' | 'guide' | 'tout'>('auto');
  const [petitEcran, setPetitEcran] = useState(false);
  const guide = mode === 'guide' || (mode === 'auto' && petitEcran);
  const titresEtapes = ['quiz-profil', 'quiz-besoins', 'quiz-fonctions'] as const;

  useEffect(() => {
    const media = window.matchMedia('(max-width: 47.99rem)');
    const synchroniser = () => setPetitEcran(media.matches);
    synchroniser();
    media.addEventListener('change', synchroniser);
    return () => media.removeEventListener('change', synchroniser);
  }, []);

  const allerEtape = (n: number) => {
    if (n < 1 || n > titresEtapes.length) return;
    if (n > 1 && !statut) {
      setEtape(1);
      requestAnimationFrame(() => {
        const champ = document.getElementById('quiz-statut') as HTMLSelectElement | null;
        champ?.focus();
        champ?.reportValidity();
      });
      return;
    }
    setEtape(n);
    requestAnimationFrame(() => document.getElementById(titresEtapes[n - 1] + '-titre')?.focus());
  };

  const titreResultat = useRef<HTMLHeadingElement>(null);
  const commence = useRef(false);

  // Préremplissage depuis un hub de famille (?metier=slug). Un slug inconnu est
  // ignoré : seul un métier de la collection peut remplir le champ.
  useEffect(() => {
    const slug = new URLSearchParams(window.location.search).get('metier');
    const metier = metiers.find((m) => m.slug === slug);
    if (metier) setMetierSaisi(metier.nom);
  }, [metiers]);

  // Le résultat apparaît sous le formulaire : le focus y est déplacé, et son
  // titre est la première chose annoncée.
  useEffect(() => {
    if (!resultat) return;
    titreResultat.current?.focus();
    // Quiz terminé : seul le logiciel retenu est transmis (mesure agrégée, sans cookie),
    // « aucun » en cas d'égalité ou sans logiciel compatible.
    envoyerMesure({ type: 'quiz_termine', outil: outilRetenu(resultat), emplacement: 'quiz' });
  }, [resultat]);

  // Quiz commencé : première saisie dans le formulaire, une fois par affichage de la page.
  const signalerDebut = () => {
    if (commence.current) return;
    commence.current = true;
    envoyerMesure({ type: 'quiz_commence', outil: 'aucun', emplacement: 'quiz' });
  };

  const calculer = (e: Event) => {
    e.preventDefault();
    if (guide && etape < 3) {
      allerEtape(etape + 1);
      return;
    }
    if (!statut) return;
    // Envoi direct avec les valeurs par défaut : le quiz compte aussi comme commencé.
    signalerDebut();
    const metierSlug = trouverMetier(metierSaisi, metiers);
    setMetierInconnu(metierSaisi.trim() && !metierSlug ? metierSaisi.trim() : null);
    setResultat(
      recommander(
        {
          metierSlug,
          statut,
          facturesParMois: volume,
          besoinComptePro: comptePro,
          expertComptable: expert,
          indispensables,
        },
        outils,
        recosParMetier,
      ),
    );
  };

  const basculer = (f: FonctionCle, coche: boolean) =>
    setIndispensables((liste) => (coche ? [...liste, f] : liste.filter((x) => x !== f)));

  const Details = ({ reco }: { reco: Recommandation }) => (
    <>
      {reco.raisons.length > 0 && (
        <p class="mt-1 text-sm">
          <span class="font-semibold">Pourquoi&nbsp;:</span> {typographier(reco.raisons.join(', '))}
          .
        </p>
      )}
      {reco.aConfirmer.length > 0 && (
        <p class="mt-1 text-sm text-ink-soft">
          <span class="font-semibold">À confirmer auprès de l’éditeur&nbsp;:</span>{' '}
          {typographier(reco.aConfirmer.join(', '))}.
        </p>
      )}
      {reco.manques.length > 0 && (
        <p class="mt-1 text-sm">
          <span class="font-semibold">Ne propose pas (vérifié)&nbsp;:</span>{' '}
          {typographier(reco.manques.join(', '))}.
        </p>
      )}
    </>
  );

  const solutions = resultat
    ? (resultat.exAequo.length > 1
        ? resultat.exAequo
        : [...(resultat.recommande ? [resultat.recommande] : []), ...resultat.alternatives]
      )
        .map((r) => r.slug)
        .slice(0, 4)
    : [];
  const annonce = !resultat
    ? ''
    : resultat.exAequo.length > 1
      ? `${resultat.exAequo.length} logiciels à égalité : ${resultat.exAequo.map((r) => r.nom).join(', ')}.`
      : resultat.recommande
        ? `Recommandation : ${resultat.recommande.nom}.`
        : 'Aucune recommandation entièrement confirmée pour vos exigences.';

  const Bouton = ({ slug, nom }: { slug: string; nom: string }) => {
    const outil = outils.find((o) => o.slug === slug);
    if (!outil) return null;
    const lien = affiliateLink(slug, outil.urlOfficielle);
    return (
      <span class="inline-flex flex-col items-start gap-1">
        <a
          href={lien.href}
          rel={lien.rel}
          class="btn-cta"
          data-emplacement={`quiz-${slug}`}
          data-outil={slug}
        >
          Aller sur le site {de(nom)}
        </a>
        {lien.mention && <span class="mention-affiliee text-xs text-ink-soft">{lien.mention}</span>}
      </span>
    );
  };

  return (
    <div>
      <form
        onSubmit={calculer}
        onInput={() => {
          signalerDebut();
          setResultat(null);
        }}
        onChange={() => {
          signalerDebut();
          setResultat(null);
        }}
        class="assistant-form quiz-assistant js-seul"
        data-mode={mode}
        data-etape={etape}
        aria-describedby="quiz-note"
      >
        <div class="assistant-reperes">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="font-semibold">Votre profil, en trois étapes</p>
            <span class="etat-puce etat-inclus">Gratuit, sans compte</span>
          </div>
          <nav aria-label="Étapes du quiz" class="assistant-etapes mt-3">
            {titresEtapes.map((id, i) => (
              <a
                key={id}
                href={`#${id}`}
                aria-current={guide && etape === i + 1 ? 'step' : undefined}
                onClick={(e) => {
                  if (guide) {
                    e.preventDefault();
                    allerEtape(i + 1);
                  } else setEtape(i + 1);
                }}
              >
                <span aria-hidden="true">{i + 1}</span> {['Activité', 'Besoins', 'Critères'][i]}
              </a>
            ))}
          </nav>
          <progress
            class="assistant-progress mt-3"
            value={nbPersonnalisees}
            max={6}
            aria-label="Questions personnalisées"
          />
          <p class="text-xs text-ink-soft" role="status">
            {nbPersonnalisees} sur 6 questions renseignées ou ajustées. Les fonctions sont
            facultatives.
          </p>
          <button
            class="assistant-mode text-sm mt-2"
            type="button"
            onClick={() => {
              if (!guide && !statut) setEtape(1);
              setMode(guide ? 'tout' : 'guide');
            }}
          >
            {guide ? 'Afficher toutes les questions' : 'Mode pas à pas'}
          </button>
        </div>
        <section
          class="surface-v4 assistant-etape"
          id="quiz-profil"
          data-quiz-etape="1"
          data-active={etape === 1 ? 'oui' : 'non'}
          aria-labelledby="quiz-profil-titre"
        >
          <p class="surtitre">Étape 1 / 3</p>
          <h2 class="text-xl mt-1" id="quiz-profil-titre" tabIndex={-1}>
            Votre activité
          </h2>
          <p class="text-xs text-ink-soft mt-2">
            Renseignez votre métier et votre statut. Vérifiez le volume proposé.
          </p>
          <div class="assistant-profil mt-3">
            <div>
              <label class="font-bold" for="quiz-metier">
                1. Votre métier
              </label>
              <input
                id="quiz-metier"
                list="quiz-metiers-liste"
                class="champ mt-1"
                placeholder={'Ex.\u00a0: plombier, infirmier libéral…'}
                value={metierSaisi}
                onInput={(e) => setMetierSaisi((e.target as HTMLInputElement).value)}
              />
              <datalist id="quiz-metiers-liste">
                {metiers.map((m) => (
                  <option value={m.nom} key={m.slug} />
                ))}
              </datalist>
            </div>

            <div>
              <label class="font-bold" for="quiz-statut">
                2. Votre statut
              </label>
              <select
                id="quiz-statut"
                class="champ mt-1"
                value={statut}
                required
                onChange={(e) =>
                  setStatut((e.target as HTMLSelectElement).value as QuizReponses['statut'])
                }
              >
                <option value="" disabled>
                  Choisir mon statut
                </option>
                <option value="micro">Micro-entreprise</option>
                <option value="ei">Entreprise individuelle</option>
                <option value="societe">Société (SASU, SARL, EURL…)</option>
              </select>
            </div>

            <div>
              <label class="font-bold" for="quiz-volume">
                3. Factures émises par mois
              </label>
              <select
                id="quiz-volume"
                class="champ mt-1"
                value={volume}
                onChange={(e) => {
                  ajuster('volume');
                  setVolume(e.currentTarget.value as QuizReponses['facturesParMois']);
                }}
              >
                <option value="moins-10">Moins de 10</option>
                <option value="10-50">Entre 10 et 50</option>
                <option value="plus-50">Plus de 50</option>
              </select>
            </div>
          </div>
        </section>
        <section
          class="surface-v4 assistant-etape"
          id="quiz-besoins"
          data-quiz-etape="2"
          data-active={etape === 2 ? 'oui' : 'non'}
          aria-labelledby="quiz-besoins-titre"
        >
          <p class="surtitre">Étape 2 / 3</p>
          <h2 class="text-xl mt-1" id="quiz-besoins-titre" tabIndex={-1}>
            Vos besoins de gestion
          </h2>
          <div class="assistant-besoins mt-3">
            <fieldset>
              <legend class="font-bold">
                4. Avez-vous besoin d'un compte professionnel&nbsp;?
              </legend>
              <label class="choix mr-2">
                <input
                  type="radio"
                  name="compte-pro"
                  checked={comptePro}
                  onChange={() => {
                    setComptePro(true);
                    ajuster('compte');
                  }}
                  onClick={() => ajuster('compte')}
                />{' '}
                Oui
              </label>
              <label class="choix">
                <input
                  type="radio"
                  name="compte-pro"
                  checked={!comptePro}
                  onChange={() => {
                    setComptePro(false);
                    ajuster('compte');
                  }}
                  onClick={() => ajuster('compte')}
                />{' '}
                Non
              </label>
            </fieldset>

            <fieldset>
              <legend class="font-bold">5. Travaillez-vous avec un expert-comptable&nbsp;?</legend>
              <label class="choix mr-2">
                <input
                  type="radio"
                  name="expert"
                  checked={expert}
                  onChange={() => {
                    setExpert(true);
                    ajuster('expert');
                  }}
                  onClick={() => ajuster('expert')}
                />{' '}
                Oui
              </label>
              <label class="choix">
                <input
                  type="radio"
                  name="expert"
                  checked={!expert}
                  onChange={() => {
                    setExpert(false);
                    ajuster('expert');
                  }}
                  onClick={() => ajuster('expert')}
                />{' '}
                Non
              </label>
            </fieldset>
          </div>
        </section>
        <section
          class="surface-v4 assistant-etape"
          id="quiz-fonctions"
          data-quiz-etape="3"
          data-active={etape === 3 ? 'oui' : 'non'}
          aria-labelledby="quiz-fonctions-titre"
        >
          <p class="surtitre">Étape 3 / 3</p>
          <h2 id="quiz-fonctions-titre" tabIndex={-1} class="text-xl mt-1">
            Vos critères de choix
          </h2>
          <fieldset class="mt-3">
            <legend class="font-bold">6. Fonctions indispensables (facultatif)</legend>
            <p class="text-sm text-ink-soft">
              Une absence vérifiée écarte le logiciel. Une fonction indispensable inconnue donne une
              piste à vérifier, pas une recommandation.
            </p>
            <div class="assistant-options mt-3">
              {(Object.keys(LIBELLES_FONCTIONS) as FonctionCle[]).map((f) => (
                <label class="choix assistant-option" key={f}>
                  <input
                    type="checkbox"
                    name="indispensables"
                    value={f}
                    checked={indispensables.includes(f)}
                    onChange={(e) => {
                      basculer(f, e.currentTarget.checked);
                      ajuster('fonctions');
                    }}
                  />{' '}
                  {LIBELLES_FONCTIONS[f]
                    .replace(/^(les |l’|une )/, '')
                    .replace(/^./, (c) => c.toUpperCase())}
                </label>
              ))}
            </div>
          </fieldset>
        </section>
        <div class="assistant-commandes-etapes" aria-label="Navigation entre les étapes">
          {etape > 1 && (
            <button class="btn-ghost" type="button" onClick={() => allerEtape(etape - 1)}>
              Retour
            </button>
          )}
          {etape < 3 && (
            <button class="btn-cta" type="button" onClick={() => allerEtape(etape + 1)}>
              Continuer <span aria-hidden="true">→</span>
            </button>
          )}
        </div>
        <div class="assistant-final surface-v4">
          <div>
            <p class="font-semibold">Prêt à comparer&nbsp;?</p>
            <p id="quiz-note" class="text-xs text-ink-soft mt-1">
              Vérifiez les valeurs proposées si vous ne les avez pas ajustées&nbsp;: volume
              inférieur à 10, compte pro et expert-comptable sur Non, aucune fonction cochée. Vos
              réponses restent dans votre navigateur.
            </p>
          </div>
          <button type="submit" class="btn-cta">
            Voir ma recommandation <span aria-hidden="true">→</span>
          </button>
        </div>
      </form>

      <p role="status" class="sr-only">
        {typographier(annonce)}
      </p>

      {resultat && (
        <section class="mt-6 surface-v4 assistant-resultat">
          {metierInconnu && (
            <p class="en-bref mb-6 text-sm">
              {typographier(
                `Métier « ${metierInconnu} » non reconnu : la recommandation ne tient pas compte de votre métier. Choisissez-le dans la liste proposée pour l'affiner.`,
              )}
            </p>
          )}
          {resultat.exAequo.length > 1 ? (
            <>
              <h2 ref={titreResultat} tabIndex={-1} class="titre-section">
                Plusieurs logiciels à égalité
              </h2>
              <p class="mt-2">
                {typographier(
                  'Les données vérifiées ne permettent pas de les départager pour votre profil. Comparez les points à confirmer avant de choisir.',
                )}
              </p>
              <ul class="liste-filets mt-4">
                {resultat.exAequo.map((r) => (
                  <li key={r.slug}>
                    <a href={`/logiciels/${r.slug}`} class="font-semibold">
                      {r.nom}
                    </a>
                    <span class="pill ml-2 align-middle text-sm font-normal">
                      {outils.find((o) => o.slug === r.slug)?.libelleTest}
                    </span>
                    <p class="mt-1">{typographier(r.justification)}</p>
                    <Details reco={r} />
                  </li>
                ))}
              </ul>
            </>
          ) : resultat.recommande ? (
            <>
              <h2 ref={titreResultat} tabIndex={-1} class="titre-section">
                Notre recommandation
              </h2>
              <div class="mt-4 assistant-recommandation">
                <p class="text-xl font-semibold">
                  <a href={`/logiciels/${resultat.recommande.slug}`}>{resultat.recommande.nom}</a>
                  <span class="pill ml-2 align-middle text-base font-normal">
                    {outils.find((o) => o.slug === resultat.recommande?.slug)?.libelleTest}
                  </span>
                </p>
                <p class="mt-1">{typographier(resultat.recommande.justification)}</p>
                <Details reco={resultat.recommande} />
                <div class="mt-3">
                  <Bouton slug={resultat.recommande.slug} nom={resultat.recommande.nom} />
                </div>
              </div>
              {resultat.alternatives.length > 0 && (
                <>
                  <h3 class="mt-8">
                    {resultat.alternatives.length === 2 ? 'Deux alternatives' : 'Une alternative'}
                  </h3>
                  <ul class="liste-filets mt-2">
                    {resultat.alternatives.map((a) => (
                      <li key={a.slug}>
                        <a href={`/logiciels/${a.slug}`} class="font-semibold">
                          {a.nom}
                        </a>
                        <p class="mt-1">{typographier(a.justification)}</p>
                        <Details reco={a} />
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          ) : (
            <>
              <h2 ref={titreResultat} tabIndex={-1} class="titre-section">
                Aucune recommandation confirmée
              </h2>
              <p class="mt-2">
                {typographier(
                  'Les données disponibles ne confirment pas toutes vos exigences pour un même logiciel. Vérifiez les pistes ou affinez vos critères.',
                )}
              </p>
            </>
          )}
          {resultat.aEtudier.length > 0 && (
            <section class="mt-8" aria-label="Solutions à confirmer">
              <h3 class="font-bold">Pistes à vérifier auprès des éditeurs</h3>
              <ul class="liste-filets mt-2">
                {resultat.aEtudier.map((r) => (
                  <li key={r.slug}>
                    <a href={`/logiciels/${r.slug}`} class="font-semibold">
                      {r.nom}
                    </a>
                    <p class="text-sm mt-1">
                      À confirmer&nbsp;: {typographier(r.aConfirmer.join(' ; '))}.
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {resultat.exclus.length > 0 && (
            <p class="mt-6 text-sm text-ink-soft">
              {typographier(
                `Écartés : ${resultat.exclus.map((x) => `${x.nom}, qui ${x.motif}`).join(' ; ')}.`,
              )}
            </p>
          )}
          <div class="mt-6 flex flex-wrap gap-3 items-center">
            {solutions.length >= 2 && (
              <a
                class="btn-ghost"
                data-parcours="quiz-comparateur"
                href={lienComparateur(solutions)}
              >
                Comparer les solutions retenues
              </a>
            )}
            <a class="lien-fleche" href="/outils/coach">
              Construire mon plan de transition et mon budget
            </a>
            <a class="text-sm" href="/logiciels">
              Comparer toutes les solutions
            </a>
          </div>
          {pack && (
            <aside class="surface-v4 mt-6 p-5">
              <p class="surtitre">Prototype · Prix envisagé 19,90 € · Aucun paiement</p>
              <h3 class="text-xl mt-2">Pack Facturation Électronique 2027</h3>
              <p>
                Gardez votre sélection, les questions à poser et votre plan de transition. Aperçu
                gratuit à imprimer ou à enregistrer en PDF.
              </p>
              <button
                type="button"
                class="btn-cta mt-4"
                onClick={() => {
                  document.getElementById('dossier')?.removeAttribute('hidden');
                  document.getElementById('livraison')?.removeAttribute('hidden');
                }}
              >
                Préparer mon dossier
              </button>
              <article id="dossier" hidden class="mt-5">
                <p class="surtitre">Efactureguide · Dossier 2027 · Simulation</p>
                <h3 class="text-xl">Mon plan de transition</h3>
                <p>
                  {metiers.find((m) => m.slug === trouverMetier(metierSaisi, metiers))?.nom ??
                    'Métier non renseigné ou non reconnu'}{' '}
                  ·{' '}
                  {statut === 'micro'
                    ? 'Micro-entreprise'
                    : statut === 'ei'
                      ? 'Entreprise individuelle'
                      : 'Société'}{' '}
                  ·{' '}
                  {
                    { 'moins-10': 'Moins de 10', '10-50': '10 à 50', 'plus-50': 'Plus de 50' }[
                      volume
                    ]
                  }{' '}
                  factures par mois
                </p>
                <p>
                  Compte professionnel demandé · {comptePro ? 'Oui' : 'Non'} · Expert-comptable ·{' '}
                  {expert ? 'Oui' : 'Non'}
                </p>
                <h4>Comparer les solutions</h4>
                {resultat.exAequo.length > 1 ? (
                  <p>Résultats à égalité. Aucun ordre de préférence.</p>
                ) : !resultat.recommande ? (
                  <p>Aucune solution confirmée. Revoyez vos critères avant de choisir.</p>
                ) : null}
                {(resultat.exAequo.length > 1
                  ? resultat.exAequo
                  : resultat.recommande
                    ? [resultat.recommande, ...resultat.alternatives]
                    : []
                ).map((r) => (
                  <section key={r.slug}>
                    <strong>{r.nom}</strong>
                    <p>{typographier(r.justification)}</p>
                    {r.manques.length > 0 && (
                      <p>Fonctions absentes · {typographier(r.manques.join(', '))}</p>
                    )}
                    {r.aConfirmer.length > 0 && (
                      <p>À vérifier · {typographier(r.aConfirmer.join(', '))}</p>
                    )}
                    <a href={'/logiciels/' + r.slug}>
                      {window.location.origin}/logiciels/{r.slug}
                    </a>
                  </section>
                ))}
                <h4>Tester avant de souscrire</h4>
                <p>
                  □ Demander un devis pour votre volume mensuel, avec options, durée et conditions
                  de sortie.
                </p>
                <p>□ Tester la réception, l’émission et la correction avec des données fictives.</p>
                {indispensables.map((f) => (
                  <p key={f}>
                    □ Vérifier que le forfait inclut {LIBELLES_FONCTIONS[f]} et tester cette
                    fonction.
                  </p>
                ))}
                {comptePro && (
                  <p>□ Chiffrer les frais bancaires et tester le rapprochement des règlements.</p>
                )}
                <p>
                  □{' '}
                  {expert
                    ? 'Valider les droits d’accès et un export avec votre cabinet.'
                    : 'Tester la récupération autonome des factures et des exports.'}
                </p>
                <h4>Préparer la bascule</h4>
                <p>
                  □ Sauvegarder les données, tester une reprise et contrôler les totaux avant de
                  résilier l’ancien outil.
                </p>
                <p>Solution retenue __________________ Coût annuel __________</p>
                <p>Responsable ______________________ Date du test __________</p>
                <p class="text-sm">
                  Aide au choix fondée sur les réponses du quiz, y compris les valeurs par défaut.
                  Confirmez les conditions auprès de chaque éditeur.
                </p>
                <button class="btn-cta mt-4" type="button" onClick={() => window.print()}>
                  Imprimer ou enregistrer en PDF
                </button>
              </article>
              <div id="livraison" hidden>
                <LivraisonDemo />
              </div>
            </aside>
          )}
        </section>
      )}
    </div>
  );
}
