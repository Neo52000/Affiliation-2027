import { useState } from 'preact/hooks';
import { budgetMigration } from '../../lib/coach';
const EXEMPLE = {
  mensuel: '15',
  utilisateurs: '2',
  options: '5',
  volume: '60',
  fixe: '100',
} as const;
type Champ = keyof typeof EXEMPLE;
const champs: { cle: Champ; label: string; max: number; min: number; step: number }[] = [
  {
    cle: 'mensuel',
    label: 'Abonnement par utilisateur / mois (€)',
    max: 1000000,
    min: 0,
    step: 0.01,
  },
  { cle: 'utilisateurs', label: 'Nombre d’utilisateurs', max: 500, min: 1, step: 1 },
  {
    cle: 'options',
    label: 'Options mensuelles pour toute l’entreprise (€)',
    max: 1000000,
    min: 0,
    step: 0.01,
  },
  {
    cle: 'volume',
    label: 'Dépassements et frais variables / an (€)',
    max: 1000000,
    min: 0,
    step: 0.01,
  },
  {
    cle: 'fixe',
    label: 'Frais ponctuels (activation, migration, formation) (€)',
    max: 1000000,
    min: 0,
    step: 0.01,
  },
];
const fmt = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
export default function BudgetFacturation() {
  const [saisie, setSaisie] = useState<Record<Champ, string>>({ ...EXEMPLE });
  const [base, setBase] = useState<'HT' | 'TTC'>('HT');
  const v = Object.fromEntries(
    champs.map((c) => [c.cle, saisie[c.cle].trim() === '' ? NaN : Number(saisie[c.cle])]),
  ) as Record<Champ, number>;
  const valide = champs.every(
    (c) => Number.isFinite(v[c.cle]) && v[c.cle] >= c.min && v[c.cle] <= c.max,
  );
  const recurrent = valide
    ? budgetMigration(v.mensuel, v.utilisateurs, 0, 12 * v.options + v.volume)
    : null;
  const initial = valide
    ? budgetMigration(v.mensuel, v.utilisateurs, v.fixe, 12 * v.options + v.volume)
    : null;
  const montant = (n: number) => fmt.format(n) + ' ' + base;
  return (
    <div class="rounded-lg border border-border p-4 sm:p-5">
      <p class="font-bold">
        Simulateur de budget : valeurs libres, sans sauvegarde ni transmission
      </p>
      <p class="text-sm text-ink-soft">
        Exemple fictif au départ. Pour un abonnement forfaitaire global, entrez son montant et un
        utilisateur.
      </p>
      <fieldset class="mt-4">
        <legend class="font-medium">Base de tous les montants</legend>
        <div class="flex gap-4">
          {(['HT', 'TTC'] as const).map((b) => (
            <label key={b} class="choix">
              <input
                type="radio"
                name="budget-base"
                checked={base === b}
                onChange={() => setBase(b)}
              />{' '}
              {b}
            </label>
          ))}
        </div>
      </fieldset>
      <div class="mt-4 grid gap-3 sm:grid-cols-2">
        {champs.map((c) => (
          <label class="block text-sm" key={c.cle}>
            {c.label}
            <input
              class="champ mt-1 w-full"
              type="number"
              inputMode={c.step === 1 ? 'numeric' : 'decimal'}
              min={c.min}
              max={c.max}
              step={c.step}
              value={saisie[c.cle]}
              onInput={(e) => setSaisie((prev) => ({ ...prev, [c.cle]: e.currentTarget.value }))}
            />
          </label>
        ))}
      </div>
      <div class="mt-5" aria-live="polite">
        {initial !== null && recurrent !== null ? (
          <dl class="grid gap-3 sm:grid-cols-2">
            <div class="rounded-lg border border-border p-4">
              <dt class="text-sm font-semibold">Première année</dt>
              <dd class="text-2xl font-bold">{montant(initial)}</dd>
              <dd class="text-xs text-ink-soft">Abonnement, options, volume et frais initiaux</dd>
            </div>
            <div class="rounded-lg border border-border p-4">
              <dt class="text-sm font-semibold">Année récurrente</dt>
              <dd class="text-2xl font-bold">{montant(recurrent)}</dd>
              <dd class="text-xs text-ink-soft">
                À tarif et volume constants, hors frais initiaux
              </dd>
            </div>
          </dl>
        ) : (
          <p role="alert" class="font-semibold text-sm">
            Renseignez des montants valides et un nombre entier d’utilisateurs (1 à 500).
          </p>
        )}
      </div>
      <button class="btn-ghost mt-4" type="button" onClick={() => setSaisie({ ...EXEMPLE })}>
        Rétablir l’exemple fictif
      </button>
      <p class="text-xs text-ink-soft mt-3">
        Calcul : 12 × (abonnement × utilisateurs + options) + frais variables annuels + frais
        initiaux pour l'année 1.
      </p>
    </div>
  );
}
