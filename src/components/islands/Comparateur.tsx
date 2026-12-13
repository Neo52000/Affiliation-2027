import { useEffect, useMemo, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { affiliateLink } from '../../lib/affiliate';
import {
  selectionComparateur,
  lienComparateur,
  type FaitsComparateur,
} from '../../lib/comparateur';
import { CRITERES_GRATUITS, etatGratuit, LIBELLES_GRATUITS } from '../../lib/gratuite';
import { formatDateFr } from '../../lib/dates';
import { envoyerMesure } from '../../lib/mesure-client';
import { libelleStatutTest } from '../../lib/statut-test';
import { PreuveGratuite } from './CouvertureGratuite';

const fonctions = [
  ['reception', 'Réception de factures électroniques'],
  ['emission', 'Émission de factures électroniques'],
  ['e_reporting', 'E-reporting'],
  ['devis', 'Devis'],
  ['acomptes', 'Acomptes'],
  ['app_mobile', 'Application mobile'],
  ['compte_pro', 'Compte professionnel'],
  ['compta', 'Comptabilité'],
  ['export_comptable', 'Export comptable'],
  ['lien_expert_comptable', 'Accès expert-comptable'],
] as const;

const fmt = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
function etat(v: boolean | null) {
  return v === true ? 'Oui' : v === false ? 'Non' : 'À confirmer';
}

export default function Comparateur({ outils }: { outils: FaitsComparateur[] }) {
  const connus = useMemo(() => outils.map((o) => o.slug), [outils]);
  const [selection, setSelection] = useState(() => selectionComparateur([], connus));
  const [saisie, setSaisie] = useState<string[]>(() => [...selection, ''].slice(0, 4));
  const [erreur, setErreur] = useState('');
  useEffect(() => {
    const depuisUrl = () => {
      const choix = new URLSearchParams(window.location.search).get('outils')?.split(',') ?? [];
      const valides = selectionComparateur(choix.slice(0, 12), connus);
      setSelection(valides);
      setSaisie([...valides, '', ''].slice(0, 4));
    };
    depuisUrl();
    window.addEventListener('popstate', depuisUrl);
    return () => window.removeEventListener('popstate', depuisUrl);
  }, [connus]);
  const retenus = selection.flatMap((slug) => outils.filter((o) => o.slug === slug));
  const modifier = (i: number, slug: string) => {
    setSaisie((prev) => Array.from({ length: 4 }, (_, n) => (n === i ? slug : (prev[n] ?? ''))));
    setErreur('');
  };
  const valider = (e: Event) => {
    e.preventDefault();
    const valides = saisie.filter((s) => connus.includes(s));
    if (valides.length < 2 || new Set(valides).size !== valides.length) {
      setErreur('Choisissez au moins deux logiciels différents.');
      return;
    }
    setSelection(valides);
    setErreur('');
    // No personal information or persistent identifier: only catalogue slugs in the URL.
    try {
      window.history.replaceState(null, '', lienComparateur(valides));
    } catch {
      /* Navigation remains useful even if history is unavailable. */
    }
    envoyerMesure({ type: 'comparaison_lancee', outil: 'aucun', emplacement: 'comparateur' });
  };

  const ligne = (label: string, render: (o: FaitsComparateur) => JSX.Element | string) => (
    <tr key={label}>
      <th scope="row" class="designation p-3 text-left align-top">
        {label}
      </th>
      {retenus.map((o) => (
        <td class="p-3 align-top" key={o.slug}>
          {render(o)}
        </td>
      ))}
    </tr>
  );

  return (
    <div>
      <form class="js-seul surface-v4 p-4" onSubmit={valider}>
        <fieldset>
          <legend class="font-bold text-lg">Votre sélection (2 à 4 solutions)</legend>
          <div class="comparaison-choix mt-3">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i}>
                <label for={`choix-comparateur-${i}`} class="block text-sm">
                  {`Logiciel ${i + 1}${i >= 2 ? ' (facultatif)' : ''}`}
                </label>
                <select
                  id={`choix-comparateur-${i}`}
                  class="champ mt-1 w-full"
                  value={saisie[i] ?? ''}
                  required={i < 2}
                  onChange={(e) => modifier(i, e.currentTarget.value)}
                >
                  <option value="">Choisir un logiciel</option>
                  {outils.map((o) => (
                    <option
                      key={o.slug}
                      value={o.slug}
                      disabled={saisie.some((s, n) => n !== i && s === o.slug)}
                    >
                      {o.nom}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </fieldset>
        <div class="mt-5 flex flex-wrap items-center gap-3">
          <button class="btn-cta" type="submit">
            Comparer ma sélection
          </button>
          <a class="lien-fleche text-sm" href={lienComparateur(selection)}>
            Lien partageable
          </a>
        </div>
        {erreur && (
          <p role="alert" class="mt-3 text-sm font-semibold">
            {erreur}
          </p>
        )}
      </form>
      <section aria-labelledby="comparaison-apercu" class="mt-6">
        <h2 id="comparaison-apercu" class="titre-section">
          Les différences essentielles
        </h2>
        <p class="mt-2 text-sm text-ink-soft" aria-live="polite">
          {retenus.length} logiciels comparés&nbsp;: {retenus.map((o) => o.nom).join(', ')}.{' '}
          <a href="#comparaison-details">Accéder au tableau détaillé</a>.
        </p>
        <div class={`comparaison-apercus comparaison-${retenus.length} mt-4`}>
          {retenus.map((o) => (
            <article class="surface-v4 comparaison-apercu" key={o.slug}>
              <h3 class="text-lg">
                <a href={`/logiciels/${o.slug}`}>{o.nom}</a>
              </h3>
              <p class="text-xs text-ink-soft">{libelleStatutTest(o.statut_test)}</p>
              <p class="mt-3">
                <span
                  class={`etat-puce ${o.est_plateforme_agreee.valeur ? 'etat-inclus' : 'etat-inconnu'}`}
                >
                  {o.est_plateforme_agreee.valeur ? '✓ PA définitive' : 'Pas PA en propre'}
                </span>
              </p>
              <div class="catalogue-prix mt-3">
                <p class="text-xs text-ink-soft">Abonnement sur 12 mois</p>
                {o.prix ? (
                  <>
                    <p class="catalogue-montant">
                      {fmt.format(o.prix.montant)} <small>{o.prix.base}</small>
                    </p>
                    <p class="text-xs">{o.prix.nom}</p>
                    {o.prix.engagement && (
                      <p class="mt-1 text-xs text-ink-soft">{o.prix.engagement}</p>
                    )}
                    {o.prix.source && o.prix.date && (
                      <a class="text-xs" href={o.prix.source} rel="noopener">
                        Tarif du {formatDateFr(o.prix.date)}
                      </a>
                    )}
                  </>
                ) : (
                  <p class="font-semibold mt-1">Tarif non relevé</p>
                )}
              </div>
              <p class="text-sm font-semibold mt-3">
                {o.offre_gratuite?.valeur === true
                  ? 'Gratuité avec conditions'
                  : o.offre_gratuite?.valeur === false
                    ? 'Pas d’offre gratuite'
                    : 'Gratuité à confirmer'}
              </p>
              {o.offre_gratuite?.valeur === true && (
                <dl class="comparaison-perimetre mt-2">
                  {CRITERES_GRATUITS.map(({ cle, nom }) => {
                    const etat = etatGratuit(o, cle);
                    return (
                      <div key={cle}>
                        <dt>{nom}</dt>
                        <dd>
                          <span class={`etat-puce etat-${etat}`}>{LIBELLES_GRATUITS[etat]}</span>
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              )}
              <p class="mt-3 text-xs text-ink-soft">
                {o.offre_gratuite?.limites ?? 'Voir le périmètre et les preuves dans le tableau.'}
              </p>
              <a class="btn-ghost text-sm mt-auto" href={`/logiciels/${o.slug}`}>
                Fiche complète <span aria-hidden="true">→</span>
              </a>
            </article>
          ))}
        </div>
      </section>
      <h2 class="titre-section mt-6" id="comparaison-details">
        Comparaison détaillée
      </h2>
      <p class="mt-2 text-sm text-ink-soft">
        Toutes les fonctions et les limites, avec leurs sources. Sur écran étroit, faites défiler le
        tableau horizontalement.
      </p>
      <div
        class="table-scroll comparaison-scroll mt-3"
        tabindex={0}
        role="region"
        aria-label="Comparaison des logiciels sélectionnés"
      >
        <table
          class={`table-chiffres comparaison-matrice comparaison-table-${retenus.length} w-full border-collapse text-sm`}
        >
          <colgroup>
            <col class="comparaison-critere" />
            {retenus.map((o) => (
              <col key={o.slug} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th scope="col" class="designation p-3 text-left">
                Critère
              </th>
              {retenus.map((o) => {
                const lien = affiliateLink(o.slug, o.url_officielle);
                return (
                  <th scope="col" class="p-3 text-left" key={o.slug}>
                    <a href={`/logiciels/${o.slug}`}>{o.nom}</a>
                    <span class="block text-xs font-normal text-ink-soft">
                      {libelleStatutTest(o.statut_test)}
                    </span>
                    <a
                      class="lien-fleche mt-2 block text-xs"
                      data-outil={o.slug}
                      data-emplacement="comparateur"
                      href={lien.href}
                      rel={lien.rel}
                      target="_blank"
                    >
                      Site éditeur
                    </a>
                    {lien.mention && <span class="block text-xs font-normal">{lien.mention}</span>}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {ligne('Profils visés', (o) => o.cible.join(', '))}
            {ligne('Immatriculation PA', (o) => (
              <a href={o.est_plateforme_agreee.source ?? '/plateformes-agreees'} rel="noopener">
                {o.est_plateforme_agreee.valeur ? 'Définitive (registre)' : 'Pas PA en propre'}
              </a>
            ))}
            {ligne('Offre gratuite', (o) => (
              <span>
                <strong>
                  {o.offre_gratuite?.valeur === true
                    ? 'Oui, avec conditions'
                    : o.offre_gratuite?.valeur === false
                      ? 'Non'
                      : 'À confirmer'}
                </strong>
                {o.offre_gratuite?.limites && (
                  <span class="mt-1 block">{o.offre_gratuite.limites}</span>
                )}
              </span>
            ))}
            {ligne('Abonnement relevé sur 12 mois', (o) =>
              o.prix ? (
                <span>
                  <strong>
                    {fmt.format(o.prix.montant)} {o.prix.base}
                  </strong>
                  <span class="block">{o.prix.nom}</span>
                  {o.prix.engagement && <span class="block text-xs">{o.prix.engagement}</span>}
                  {o.prix.source && o.prix.date && (
                    <a class="block text-xs" href={o.prix.source} rel="noopener">
                      Tarif du {formatDateFr(o.prix.date)}
                    </a>
                  )}
                </span>
              ) : (
                <span class="text-ink-soft">Non relevé</span>
              ),
            )}
            <tr>
              <th scope="colgroup" colSpan={retenus.length + 1} class="bg-paper-soft p-3 text-left">
                Services de la PA dans la formule gratuite
              </th>
            </tr>
            {CRITERES_GRATUITS.map(({ cle, nom }) =>
              ligne(nom, (o) => <PreuveGratuite outil={o} critere={cle} />),
            )}
            {ligne('Relevé des preuves gratuites', (o) =>
              o.offre_gratuite?.couverture_pa
                ? formatDateFr(o.offre_gratuite.couverture_pa.date_releve)
                : 'À confirmer',
            )}
            <tr>
              <th scope="colgroup" colSpan={retenus.length + 1} class="bg-paper-soft p-3 text-left">
                Fonctions déclarées du logiciel (toutes offres)
              </th>
            </tr>
            {fonctions.map(([cle, nom]) =>
              ligne(nom, (o) => (
                <span
                  class={`etat-puce etat-${o.fonctionnalites[cle] === true ? 'inclus' : o.fonctionnalites[cle] === false ? 'non_inclus' : 'inconnu'}`}
                >
                  {o.fonctionnalites[cle] === true ? '✓ ' : ''}
                  {etat(o.fonctionnalites[cle])}
                </span>
              )),
            )}
            {ligne('Points de vigilance', (o) => (
              <ul class="list-disc pl-4 space-y-1">
                {o.points_faibles.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            ))}
            {ligne('Fiche mise à jour', (o) => formatDateFr(o.date_maj))}
          </tbody>
        </table>
      </div>
      <p class="mt-4 text-sm text-ink-soft">
        L'abonnement sur 12 mois est le prix relevé le moins cher en HT (ou TTC si aucun tarif HT),
        hors options, volumes supplémentaires et frais ponctuels. Ce montant n'est pas le coût
        global de la solution, ni nécessairement le plan qui couvre tous vos besoins. Les fonctions
        générales ne sont pas forcément incluses dans l'offre gratuite.
      </p>
      <p class="mt-2 text-sm">
        Retrouvez la légende et les conditions de gratuité dans le{' '}
        <a href="/guides/logiciel-facturation-electronique-gratuit">guide des offres gratuites</a>.
      </p>
    </div>
  );
}
