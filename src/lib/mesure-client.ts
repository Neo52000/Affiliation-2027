/**
 * Envoi des événements de mesure (src/lib/mesure.ts) depuis le navigateur :
 * sendBeacon, sans cookie ni identifiant, et silencieux en cas d'échec.
 * Aucun envoi sans sendBeacon (navigateur ancien) : la page n'en dépend pas.
 */
import { estParcours, donneesParcours, type IdParcours } from './parcours';
export interface EvenementClient {
  type:
    | 'quiz_commence'
    | 'quiz_termine'
    | 'clic_editeur'
    | 'coach_commence'
    | 'coach_termine'
    | 'kit_telecharge'
    | 'comparaison_lancee'
    | 'flux_analyse'
    | 'clic_parcours';
  outil: string;
  emplacement: string;
}

export function envoyerMesure(e: EvenementClient): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      navigator.sendBeacon('/api/mesure', JSON.stringify(e));
    }
  } catch {
    // La mesure ne doit jamais gêner la navigation.
  }
}

/** Clic sur un bouton éditeur (`data-outil` + `data-emplacement`), où qu'il soit dans la page. */
export function suivreClics(racine: Document = document): void {
  racine.addEventListener('click', (ev) => {
    const cible =
      ev.target instanceof Element ? ev.target.closest('a[data-outil], a[data-parcours]') : null;
    if (!(cible instanceof HTMLAnchorElement)) return;
    const { outil, emplacement, parcours } = cible.dataset;
    if (estParcours(parcours)) {
      envoyerMesure({ type: 'clic_parcours', outil: 'aucun', emplacement: parcours });
      return;
    }
    if (outil && emplacement) envoyerMesure({ type: 'clic_editeur', outil, emplacement });
  });
}

export interface TotalMesure {
  jour: string;
  type: EvenementClient['type'];
  outil: string;
  emplacement: string;
  n: number;
}

/** Quiz commencés et terminés sur la fenêtre lue (tous logiciels confondus). */
export function syntheseQuiz(totaux: readonly TotalMesure[]): {
  commences: number;
  termines: number;
} {
  let commences = 0;
  let termines = 0;
  for (const t of totaux) {
    if (t.type === 'quiz_commence') commences += t.n;
    else if (t.type === 'quiz_termine') termines += t.n;
  }
  return { commences, termines };
}

/** Entonnoir par logiciel sur la fenêtre lue : quiz terminés (logiciel retenu) et clics éditeur. */
export function syntheseParOutil(
  totaux: readonly TotalMesure[],
): { outil: string; quiz: number; clics: number }[] {
  const lignes = new Map<string, { outil: string; quiz: number; clics: number }>();
  for (const t of totaux) {
    if ((t.type !== 'quiz_termine' && t.type !== 'clic_editeur') || t.outil === 'aucun') continue;
    const l = lignes.get(t.outil) ?? { outil: t.outil, quiz: 0, clics: 0 };
    if (t.type === 'quiz_termine') l.quiz += t.n;
    else l.clics += t.n;
    lignes.set(t.outil, l);
  }
  return [...lignes.values()].sort((a, b) => b.clics - a.clics || a.outil.localeCompare(b.outil));
}

/** Aggregate real outbound clicks by their existing emplacement, not visitors or purchases. */
export function syntheseParEmplacement(
  totaux: readonly TotalMesure[],
): { emplacement: string; clics: number }[] {
  const groupes = new Map<string, number>();
  for (const t of totaux) {
    if (t.type === 'clic_editeur')
      groupes.set(t.emplacement, (groupes.get(t.emplacement) ?? 0) + t.n);
  }
  return [...groupes]
    .map(([emplacement, clics]) => ({ emplacement, clics }))
    .sort((a, b) => b.clics - a.clics || a.emplacement.localeCompare(b.emplacement));
}

/** Counts of fixed internal actions, not sessions or a multi-step attribution. */
export function syntheseParcours(totaux: readonly TotalMesure[]) {
  const groupes = new Map<IdParcours, number>();
  for (const t of totaux) {
    if (t.type !== 'clic_parcours' || !estParcours(t.emplacement)) continue;
    groupes.set(t.emplacement, (groupes.get(t.emplacement) ?? 0) + t.n);
  }
  return [...groupes]
    .map(([id, clics]) => ({ id, clics, ...donneesParcours(id) }))
    .sort((a, b) => b.clics - a.clics || a.id.localeCompare(b.id));
}
