import { useMemo, useState } from 'preact/hooks';
import { normaliserMetier } from '../../lib/quiz';

interface Metier {
  nom: string;
  slug: string;
  famille: string;
}

interface FamilleRecherche {
  famille: string;
  label: string;
  nb: number;
  hub: boolean;
}

export default function RechercheMetier({
  metiers,
  familles,
}: {
  metiers: Metier[];
  familles: FamilleRecherche[];
}) {
  const [saisie, setSaisie] = useState('');
  const terme = normaliserMetier(saisie).trim();
  const resultats = useMemo(() => {
    if (!terme) return [];
    const mots = terme.split(/\s+/);
    return metiers
      .filter((m) => mots.every((mot) => normaliserMetier(m.nom + ' ' + m.famille).includes(mot)))
      .sort((a, b) => {
        const priorite = (m: Metier) => Number(normaliserMetier(m.nom).startsWith(terme));
        return priorite(b) - priorite(a) || a.nom.localeCompare(b.nom, 'fr');
      });
  }, [metiers, terme]);

  const famillesTrouvees = terme
    ? familles.filter((f) => f.hub && normaliserMetier(f.label).includes(terme))
    : [];

  return (
    <div class="recherche-metier">
      <div class="js-seul">
        <label class="block font-semibold" for="recherche-metier-accueil">
          Recherchez votre métier
        </label>
        <div class="recherche-metier-champ mt-2">
          <svg
            aria-hidden="true"
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          >
            <circle cx="10.5" cy="10.5" r="6.5" />
            <path d="m15.5 15.5 5 5" strokeLinecap="round" />
          </svg>
          <input
            class="champ"
            id="recherche-metier-accueil"
            type="search"
            autocomplete="off"
            placeholder="Artisan, libraire, consultant…"
            value={saisie}
            onInput={(e) => setSaisie(e.currentTarget.value)}
            aria-describedby="recherche-metier-info"
            aria-controls="recherche-metier-resultats"
          />
        </div>
        <p id="recherche-metier-info" class="text-xs text-ink-soft mt-2" role="status">
          {terme
            ? resultats.length === 0
              ? 'Aucune correspondance. Essayez un intitulé plus court.'
              : `${resultats.length} métier(s) trouvé(s)${resultats.length > 6 ? ', six affichés' : ''}.`
            : `${metiers.length} fiches métier avec obligations, exemples et logiciels.`}
        </p>
        <ul id="recherche-metier-resultats" class="recherche-metier-resultats">
          {famillesTrouvees.map((f) => (
            <li key={f.famille}>
              <a href={`/metiers/${f.famille}`} data-parcours="accueil-recherche-metier">
                <span>
                  <strong>{f.label}</strong>{' '}
                  <span class="text-xs text-ink-soft">({f.nb} métiers)</span>
                </span>
                <span aria-hidden="true">→</span>
              </a>
            </li>
          ))}
          {resultats.slice(0, 6).map((m) => (
            <li key={m.slug}>
              <a
                href={`/facturation-electronique/${m.slug}`}
                data-parcours="accueil-recherche-metier"
              >
                <span>{m.nom}</span>
                <span aria-hidden="true">→</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
      <a class="lien-fleche mt-2 inline-block text-sm" href="#acces-familles">
        Explorer tous les métiers
      </a>
    </div>
  );
}
