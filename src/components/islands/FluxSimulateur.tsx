import { useState } from 'preact/hooks';
import {
  analyserFlux,
  LIBELLES_FLUX,
  type SaisieFlux,
  type ResultatFlux,
  type CleFlux,
} from '../../lib/flux';
import { envoyerMesure } from '../../lib/mesure-client';
import { PARCOURS } from '../../lib/parcours';
import { formatDateFr } from '../../lib/dates';

interface Props {
  reception: string;
  emission: string;
  reporting: string;
}
const choix: {
  cle: keyof SaisieFlux;
  libelle: string;
  options: [string, string][];
  aide?: string;
}[] = [
  {
    cle: 'assujettissement',
    libelle: '1. Votre structure est-elle assujettie à la TVA ?',
    options: [
      ['assujetti', 'Oui, y compris franchise en base ou activité exonérée'],
      ['non-assujetti', 'Non, situation confirmée'],
      ['inconnu', 'Je ne sais pas'],
    ],
    aide: 'Le statut juridique et l’absence de TVA sur une facture ne suffisent pas à répondre.',
  },
  {
    cle: 'nature',
    libelle: '2. Quelle est la nature fiscale de cette vente ?',
    options: [
      ['dans-champ', 'Dans le champ de la réforme (TVA ou franchise en base, par exemple)'],
      [
        'exoneree-261',
        'Exonérée et dispensée de facturation (articles 261 à 261 E du CGI), situation confirmée',
      ],
      ['inconnu', 'À confirmer'],
    ],
    aide: 'Ce simulateur ne qualifie pas juridiquement l’activité. Pour une opération exonérée, vérifiez la disposition applicable.',
  },
  {
    cle: 'client',
    libelle: '3. À qui vendez-vous ?',
    options: [
      ['b2b-fr', 'Professionnel assujetti établi en France, opération domestique'],
      ['non-assujetti', 'Particulier ou structure non assujettie en France'],
      ['b2b-etranger', 'Professionnel établi à l’étranger'],
      ['autre', 'Secteur public, autre situation ou incertitude'],
    ],
  },
  {
    cle: 'paiement',
    libelle: '4. Cette opération relève-t-elle du reporting de paiement ?',
    options: [
      [
        'attendu',
        'Oui, confirmé (exigibilité à l’encaissement / prestation en franchise concernée)',
      ],
      ['hors', 'Non, confirmé (débits, autoliquidation, livraison hors acompte concerné...)'],
      ['inconnu', 'À confirmer'],
    ],
    aide: 'La question porte sur les données de paiement réglementaires, pas sur le moyen de paiement utilisé.',
  },
];
const depart: SaisieFlux = {
  assujettissement: 'inconnu',
  nature: 'inconnu',
  client: 'autre',
  paiement: 'inconnu',
};
const labels = { oui: 'Concerné', non: 'Non concerné pour ce cas', confirmer: 'À confirmer' };
export default function FluxSimulateur({ reception, emission, reporting }: Props) {
  const [saisie, setSaisie] = useState<SaisieFlux>({ ...depart });
  const [resultat, setResultat] = useState<ResultatFlux | null>(null);
  const dates: Record<CleFlux, string> = {
    reception,
    emission,
    transaction: reporting,
    paiement: reporting,
  };
  const soumettre = (e: Event) => {
    e.preventDefault();
    setResultat(analyserFlux(saisie));
    envoyerMesure({ type: 'flux_analyse', outil: 'aucun', emplacement: 'flux' });
  };
  return (
    <div>
      <form class="rounded-lg border border-border p-4 js-seul" onSubmit={soumettre}>
        <div class="grid gap-4 sm:grid-cols-2">
          {choix.map((c) => (
            <div key={c.cle}>
              <label class="block font-semibold" for={`flux-${c.cle}`}>
                {c.libelle}
              </label>
              <select
                class="champ mt-2 w-full"
                id={`flux-${c.cle}`}
                value={saisie[c.cle]}
                disabled={c.cle !== 'assujettissement' && saisie.assujettissement !== 'assujetti'}
                onChange={(e) => {
                  setSaisie((p) => ({ ...p, [c.cle]: e.currentTarget.value }));
                  setResultat(null);
                }}
              >
                {c.options.map(([v, texte]) => (
                  <option value={v} key={v}>
                    {texte}
                  </option>
                ))}
              </select>
              {c.aide && <p class="mt-1 text-xs text-ink-soft">{c.aide}</p>}
            </div>
          ))}
        </div>
        <button class="btn-cta mt-5" type="submit">
          Voir mon analyse
        </button>
      </form>
      {resultat && (
        <section class="mt-6" aria-live="polite" aria-label="Résultat de l’analyse des flux">
          <h2 class="titre-section">Vos repères pour cette opération</h2>
          <div class="grid gap-3 mt-4 sm:grid-cols-2">
            {(Object.keys(LIBELLES_FLUX) as CleFlux[]).map((c) => {
              const v = resultat[c];
              return (
                <article key={c} class="rounded-lg border border-border p-4">
                  <h3 class="font-bold">{LIBELLES_FLUX[c]}</h3>
                  <p
                    class={
                      v.etat === 'oui' ? 'font-semibold statut-oui mt-2' : 'font-semibold mt-2'
                    }
                  >
                    {labels[v.etat]}
                  </p>
                  {v.etat === 'oui' && <p class="text-sm">Échéance : {formatDateFr(dates[c])}</p>}
                  <p class="mt-3 text-sm">{v.motif}</p>
                  <p class="mt-2 text-sm">
                    <a rel="noopener" href={v.source}>
                      Source DGFiP
                    </a>
                  </p>
                </article>
              );
            })}
          </div>
          <p class="mt-4 text-sm text-ink-soft">
            Repères généraux pour une vente et une structure établies en France. Faites valider
            votre situation par votre expert-comptable ou la DGFiP. Les réponses restent dans votre
            navigateur : seul le lancement du calcul est compté.
          </p>
          {resultat.reception.etat === 'oui' && (
            <div class="mt-4 flex flex-wrap gap-3">
              <a
                class="btn-cta"
                href={PARCOURS['flux-comparateur'].href}
                data-parcours="flux-comparateur"
              >
                {PARCOURS['flux-comparateur'].libelle}
              </a>
              <a
                class="lien-fleche"
                href={PARCOURS['flux-gratuit'].href}
                data-parcours="flux-gratuit"
              >
                {PARCOURS['flux-gratuit'].libelle}
              </a>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
