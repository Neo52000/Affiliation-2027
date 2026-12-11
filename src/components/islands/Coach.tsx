import { useRef, useState } from 'preact/hooks';
import {
  budgetMigration,
  ETAPES_MIGRATION,
  planMigration,
  type EtatMigration,
} from '../../lib/coach';
import { recommander, type FonctionCle, type OutilFacts, type QuizReponses } from '../../lib/quiz';
import { envoyerMesure } from '../../lib/mesure-client';
import { lienComparateur } from '../../lib/comparateur';
interface Offre {
  nom: string;
  slug: string;
  gratuit: string | null;
  abonnement: string | null;
}
interface Props {
  outils: OutilFacts[];
  offres: Offre[];
}
const initial = Object.fromEntries(ETAPES_MIGRATION.map((e) => [e.cle, false])) as EtatMigration;
const euros = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
export default function Coach({ outils, offres }: Props) {
  const [statut, setStatut] = useState<QuizReponses['statut']>('societe');
  const [volume, setVolume] = useState<QuizReponses['facturesParMois']>('10-50');
  const [expert, setExpert] = useState(true),
    [compte, setCompte] = useState(false);
  const [fonctions, setFonctions] = useState<FonctionCle[]>(['devis', 'export_comptable']);
  const [etat, setEtat] = useState(initial);
  const [prix, setPrix] = useState(''),
    [licences, setLicences] = useState('1'),
    [fixe, setFixe] = useState('0'),
    [variable, setVariable] = useState('0');
  const [resultat, setResultat] = useState<ReturnType<typeof recommander> | null>(null);
  const resultatRef = useRef<HTMLHeadingElement>(null),
    commence = useRef(false);
  const debut = () => {
    if (!commence.current) {
      commence.current = true;
      envoyerMesure({ type: 'coach_commence', outil: 'aucun', emplacement: 'coach' });
    }
  };
  const plan = planMigration(etat),
    faits = plan.filter((e) => e.termine).length;
  const budget =
    prix.trim() === ''
      ? null
      : budgetMigration(Number(prix), Number(licences), Number(fixe), Number(variable));
  const choix = resultat
    ? resultat.exAequo.length > 1
      ? resultat.exAequo
      : [resultat.recommande, ...resultat.alternatives].filter((r) => r !== null)
    : [];
  const telecharger = () => {
    const lignes = [
      'EFACTURE COACH — Mon plan de migration',
      '',
      'Document de travail à valider avec mon éditeur et mon expert-comptable.',
      `Statut : ${statut} ; factures/mois : ${volume}`,
      `Préparation : ${faits}/6 étapes déclarées terminées.`,
      '',
      ...plan.map((e, i) => `${i + 1}. [${e.termine ? 'x' : ' '}] ${e.titre}\n   ${e.conseil}`),
      '',
      'Solutions documentées :',
      ...choix.map(
        (r) =>
          `- ${r.nom} : ${r.justification} ; à confirmer : ${r.aConfirmer.join('; ') || 'conditions contractuelles et quotas'}`,
      ),
      ...(resultat?.aEtudier ?? []).map((r) => `- Piste : ${r.nom} — ${r.aConfirmer.join('; ')}`),
      '',
      budget === null
        ? 'Budget non renseigné.'
        : `Budget simulé : ${euros.format(budget)} HT sur 12 mois selon mes saisies.`,
      '',
      'Registre officiel : https://www.impots.gouv.fr/je-consulte-la-liste-des-plateformes-agreees',
    ];
    const url = URL.createObjectURL(
      new Blob([lignes.join('\n')], { type: 'text/plain;charset=utf-8' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mon-plan-migration-2027.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    envoyerMesure({ type: 'kit_telecharge', outil: 'aucun', emplacement: 'coach' });
  };
  return (
    <div class="space-y-8">
      <form
        class="assistant-form coach-assistant"
        onInput={() => {
          debut();
          setResultat(null);
        }}
        onChange={() => {
          debut();
          setResultat(null);
        }}
        onSubmit={(e) => {
          e.preventDefault();
          debut();
          setResultat(
            recommander(
              {
                metierSlug: null,
                statut,
                facturesParMois: volume,
                besoinComptePro: compte,
                expertComptable: expert,
                indispensables: fonctions,
              },
              outils,
              {},
            ),
          );
          envoyerMesure({ type: 'coach_termine', outil: 'aucun', emplacement: 'coach' });
          requestAnimationFrame(() => resultatRef.current?.focus());
        }}
      >
        <div class="assistant-reperes">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="font-semibold">Mon tableau de préparation</p>
            <span class="etat-puce etat-inclus">
              {faits} / {plan.length} tâches réalisées
            </span>
          </div>
          <nav aria-label="Étapes du diagnostic" class="assistant-etapes mt-3">
            <a href="#coach-profil">
              <span aria-hidden="true">1</span> Entreprise
            </a>
            <a href="#coach-preparation">
              <span aria-hidden="true">2</span> Préparation
            </a>
            <a href="#coach-budget">
              <span aria-hidden="true">3</span> Budget
            </a>
          </nav>
          <p class="mt-3 text-xs text-ink-soft">
            Priorité suivante&nbsp;:{' '}
            {plan.find((e) => !e.termine)?.titre ?? 'Maintenir vos procédures à jour'}.
          </p>
        </div>
        <fieldset id="coach-profil" class="surface-v4 assistant-etape space-y-4">
          <legend class="font-bold px-2">1. Mon entreprise</legend>
          <p class="text-sm text-ink-soft">
            Les valeurs proposées sont un exemple (société, 10 à 50 factures, expert-comptable,
            devis et export). Adaptez-les à votre entreprise.
          </p>
          <div class="grid gap-4 sm:grid-cols-2">
            <label>
              Statut
              <select
                class="champ mt-1 w-full"
                value={statut}
                onChange={(e) => setStatut(e.currentTarget.value as QuizReponses['statut'])}
              >
                <option value="micro">Micro-entreprise</option>
                <option value="ei">Entreprise individuelle</option>
                <option value="societe">Société</option>
              </select>
            </label>
            <label>
              Factures émises par mois
              <select
                class="champ mt-1 w-full"
                value={volume}
                onChange={(e) =>
                  setVolume(e.currentTarget.value as QuizReponses['facturesParMois'])
                }
              >
                <option value="moins-10">Moins de 10</option>
                <option value="10-50">10 à 50</option>
                <option value="plus-50">Plus de 50</option>
              </select>
            </label>
          </div>
          <label class="block">
            <input
              type="checkbox"
              checked={expert}
              onChange={(e) => setExpert(e.currentTarget.checked)}
            />{' '}
            Je travaille avec un expert-comptable
          </label>
          <label class="block">
            <input
              type="checkbox"
              checked={compte}
              onChange={(e) => setCompte(e.currentTarget.checked)}
            />{' '}
            Compte professionnel intégré indispensable
          </label>
          <p class="font-semibold">Fonctions indispensables</p>
          <div class="flex flex-wrap gap-4">
            {(
              [
                ['devis', 'Devis'],
                ['acomptes', 'Acomptes'],
                ['app_mobile', 'Mobile'],
                ['export_comptable', 'Export comptable'],
              ] as const
            ).map(([f, l]) => (
              <label key={f}>
                <input
                  type="checkbox"
                  checked={fonctions.includes(f)}
                  onChange={(e) => {
                    const checked = e.currentTarget.checked;
                    setFonctions((v) => (checked ? [...v, f] : v.filter((x) => x !== f)));
                  }}
                />{' '}
                {l}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset id="coach-preparation" class="surface-v4 assistant-etape">
          <legend class="font-bold px-2">2. Ma préparation à la réforme</legend>
          <p class="text-sm text-ink-soft">
            Cochez les tâches réellement terminées. Ce bilan ne certifie pas votre conformité.
          </p>
          <progress
            class="assistant-progress mt-3"
            max={plan.length}
            value={faits}
            aria-label="Préparation"
          />
          <p class="text-sm" role="status">
            {faits} sur {plan.length} étapes déclarées réalisées.
          </p>
          <ul class="assistant-checklist mt-4">
            {plan.map((e) => (
              <li class={e.termine ? 'tache-terminee' : ''} key={e.cle}>
                <label class="font-semibold">
                  <input
                    type="checkbox"
                    checked={etat[e.cle]}
                    onChange={(ev) => {
                      const checked = ev.currentTarget.checked;
                      setEtat((v) => ({ ...v, [e.cle]: checked }));
                    }}
                  />{' '}
                  {e.titre}
                </label>
                <p class="ml-5 text-sm text-ink-soft">{e.conseil}</p>
              </li>
            ))}
          </ul>
        </fieldset>
        <fieldset id="coach-budget" class="surface-v4 assistant-etape">
          <legend class="font-bold px-2">3. Budget de première année, facultatif</legend>
          <p class="text-sm text-ink-soft">
            Saisissez les montants HT de votre devis, options et volumes de réception compris.
          </p>
          <div class="mt-4 grid gap-4 sm:grid-cols-2">
            <label>
              Abonnement mensuel HT par licence (€)
              <input
                class="champ mt-1 w-full"
                type="number"
                min="0"
                step="0.01"
                value={prix}
                onInput={(e) => setPrix(e.currentTarget.value)}
              />
            </label>
            <label>
              Licences (ou 1 si forfait global)
              <input
                class="champ mt-1 w-full"
                type="number"
                min="1"
                max="500"
                value={licences}
                onInput={(e) => setLicences(e.currentTarget.value)}
              />
            </label>
            <label>
              Installation / migration HT (€)
              <input
                class="champ mt-1 w-full"
                type="number"
                min="0"
                step="0.01"
                value={fixe}
                onInput={(e) => setFixe(e.currentTarget.value)}
              />
            </label>
            <label>
              Options et consommation sur 12 mois HT (€)
              <input
                class="champ mt-1 w-full"
                type="number"
                min="0"
                step="0.01"
                value={variable}
                onInput={(e) => setVariable(e.currentTarget.value)}
              />
            </label>
          </div>
          {budget !== null && (
            <div class="assistant-recommandation mt-4">
              <p class="text-xs text-ink-soft">Budget simulé sur 12 mois</p>
              <p class="catalogue-montant">
                {euros.format(budget)} <small>HT</small>
              </p>
              <p class="text-sm text-ink-soft">
                Selon vos saisies, frais et options inclus s'ils sont renseignés.
              </p>
            </div>
          )}
        </fieldset>
        <div class="assistant-final surface-v4">
          <p class="text-sm text-ink-soft">
            Obtenez vos prochaines étapes, une sélection argumentée de logiciels et votre plan à
            télécharger.
          </p>
          <button class="btn-cta" type="submit">
            Générer mon diagnostic <span aria-hidden="true">→</span>
          </button>
        </div>
      </form>
      {resultat && (
        <section aria-labelledby="coach-resultat" class="surface-v4 assistant-resultat">
          <h2 ref={resultatRef} class="titre-section" id="coach-resultat" tabIndex={-1}>
            Mon plan de transition
          </h2>
          <div class="assistant-recommandation mt-4">
            <p class="surtitre">
              {faits} / {plan.length} tâches réalisées
            </p>
            <p class="font-bold mt-2">
              Priorité&nbsp;:{' '}
              {plan.find((e) => !e.termine)?.titre ?? 'Maintenir vos procédures à jour'}.
            </p>
            {budget !== null && (
              <p class="text-sm mt-2">
                Budget simulé&nbsp;: <strong>{euros.format(budget)} HT</strong> sur 12 mois.
              </p>
            )}
          </div>
          <h3 class="font-bold mt-6">Solutions documentées à comparer</h3>
          {choix.length === 0 ? (
            <p>Aucun logiciel ne confirme toutes vos exigences. Vérifiez les pistes ci-dessous.</p>
          ) : (
            <ul class="liste-filets mt-3">
              {choix.map((r) => {
                const o = offres.find((x) => x.slug === r.slug);
                return (
                  <li key={r.slug}>
                    <a href={`/logiciels/${r.slug}`} class="font-bold">
                      {r.nom}
                    </a>
                    <p>{r.justification}</p>
                    {o?.gratuit && <p class="text-sm">Gratuité : {o.gratuit}</p>}
                    {o?.abonnement && <p class="text-sm">Tarif relevé : {o.abonnement}</p>}
                    {r.aConfirmer.length > 0 && (
                      <p class="text-sm">À confirmer : {r.aConfirmer.join(' ; ')}.</p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {resultat.aEtudier.length > 0 && (
            <>
              <h3 class="font-bold mt-6">Pistes à confirmer</h3>
              <ul class="liste-filets mt-2">
                {resultat.aEtudier.map((r) => (
                  <li key={r.slug}>
                    <a href={`/logiciels/${r.slug}`}>{r.nom}</a> : {r.aConfirmer.join(' ; ')}
                  </li>
                ))}
              </ul>
            </>
          )}
          <div class="mt-6 flex flex-wrap gap-3">
            <button class="btn-cta" type="button" onClick={telecharger}>
              Télécharger mon plan personnalisé
            </button>
            {choix.length >= 2 && (
              <a
                class="btn-ghost"
                data-parcours="coach-comparateur"
                href={lienComparateur(choix.map((r) => r.slug).slice(0, 4))}
              >
                Comparer les solutions retenues
              </a>
            )}
          </div>
          <p class="text-sm text-ink-soft mt-3">
            Gratuit, sans compte. Le fichier est créé sur votre appareil, sans transmission des
            réponses.
          </p>
        </section>
      )}
    </div>
  );
}
