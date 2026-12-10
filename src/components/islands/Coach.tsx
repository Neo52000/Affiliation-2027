import { useRef, useState } from 'preact/hooks';
import {
  budgetMigration,
  ETAPES_MIGRATION,
  planMigration,
  type EtatMigration,
} from '../../lib/coach';
import { recommander, type FonctionCle, type OutilFacts, type QuizReponses } from '../../lib/quiz';
import { envoyerMesure } from '../../lib/mesure-client';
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
        class="space-y-6"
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
        <fieldset class="rounded-lg border border-border p-4 space-y-4">
          <legend class="font-bold px-2">1. Mon entreprise</legend>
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
        <fieldset class="rounded-lg border border-border p-4">
          <legend class="font-bold px-2">2. Ma préparation à la réforme</legend>
          <p class="text-sm text-ink-soft">
            Cochez les tâches réellement terminées. Ce bilan ne certifie pas votre conformité.
          </p>
          <progress class="w-full mt-3" max={6} value={faits} aria-label="Préparation" />
          <p class="text-sm" role="status">
            {faits} sur 6 étapes déclarées réalisées.
          </p>
          <ul class="mt-4 space-y-3">
            {plan.map((e) => (
              <li key={e.cle}>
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
        <fieldset class="rounded-lg border border-border p-4">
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
            <p class="en-bref mt-4">
              <strong>{euros.format(budget)} HT</strong> sur 12 mois, selon vos saisies.
            </p>
          )}
        </fieldset>
        <button class="btn-cta" type="submit">
          Générer mon diagnostic
        </button>
      </form>
      {resultat && (
        <section aria-labelledby="coach-resultat">
          <h2 ref={resultatRef} class="titre-section" id="coach-resultat" tabIndex={-1}>
            Mon plan de transition
          </h2>
          <p class="mt-3">
            Priorité : {plan.find((e) => !e.termine)?.titre ?? 'Maintenir vos procédures à jour'}.
          </p>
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
          <button class="btn-cta mt-6" type="button" onClick={telecharger}>
            Télécharger mon plan personnalisé
          </button>
          <p class="text-sm text-ink-soft mt-3">
            Gratuit, sans compte. Le fichier est créé sur votre appareil, sans transmission des
            réponses.
          </p>
        </section>
      )}
    </div>
  );
}
