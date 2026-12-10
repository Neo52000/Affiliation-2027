import {
  LIBELLES_GRATUITS,
  CRITERES_GRATUITS,
  preuveGratuite,
  type CritereGratuit,
} from '../../lib/gratuite';
import type { Outil } from '../../lib/schemas';
import { formatDateFr } from '../../lib/dates';

/** Also SSR-rendered without hydration in the guide and the individual product sheets. */
export function PreuveGratuite({
  outil,
  critere,
}: {
  outil: Pick<Outil, 'offre_gratuite'>;
  critere: CritereGratuit;
}) {
  if (!outil.offre_gratuite?.valeur) return <span class="text-ink-soft">Sans offre vérifiée</span>;
  const preuve = preuveGratuite(outil, critere);
  if (!preuve) return <span class="text-ink-soft">{LIBELLES_GRATUITS.inconnu}</span>;
  return (
    <span>
      <a
        class={preuve.etat === 'inclus' ? 'font-semibold statut-oui' : 'font-medium'}
        href={preuve.source}
        aria-label={LIBELLES_GRATUITS[preuve.etat] + ' — source éditeur'}
        rel="noopener"
      >
        {LIBELLES_GRATUITS[preuve.etat]}
      </a>
      {preuve.precision && <span class="mt-1 block text-xs text-ink-soft">{preuve.precision}</span>}
    </span>
  );
}
export default function CouvertureGratuite({ outil }: { outil: Pick<Outil, 'offre_gratuite'> }) {
  const couverture = outil.offre_gratuite?.couverture_pa;
  if (!couverture || !outil.offre_gratuite?.valeur) return null;
  return (
    <div class="mt-4 rounded-lg border border-border p-4 text-sm">
      <p class="font-bold">Services de la PA dans l’offre {couverture.offre}</p>
      <dl class="mt-3 grid gap-3 sm:grid-cols-2">
        {CRITERES_GRATUITS.map(({ cle, nom }) => (
          <div key={cle} class="border-t border-border pt-2">
            <dt class="font-medium">{nom}</dt>
            <dd class="mt-1">
              <PreuveGratuite outil={outil} critere={cle} />
            </dd>
          </div>
        ))}
      </dl>
      <p class="mt-3 text-xs text-ink-soft">
        Relevé éditeur du {formatDateFr(couverture.date_releve)}. Les liens mènent aux
        justificatifs. Les limites de l’offre s’appliquent ; ce n’est pas un test ni une garantie de
        conformité.
      </p>
    </div>
  );
}
