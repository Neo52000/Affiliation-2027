export type StatutPartenaire =
  'a_etudier' | 'a_candidater' | 'demande_envoyee' | 'relance' | 'accepte' | 'refuse' | 'suspendu';
export const STATUTS_PARTENAIRE: Record<StatutPartenaire, string> = {
  a_etudier: 'À étudier',
  a_candidater: 'À candidater',
  demande_envoyee: 'Demande envoyée',
  relance: 'Relance à préparer',
  accepte: 'Accepté (preuve externe)',
  refuse: 'Refusé',
  suspendu: 'Suspendu',
};
export interface Partenaire {
  slug: string;
  nom: string;
  programme: string;
  url: string | null;
  condition: string;
  date_releve: string | null;
  priorite: string;
}
export interface SourceVeille {
  id: string;
  slug: string;
  categorie: string;
  nom: string;
  url: string;
  date_reference: string;
}
export interface EtatSource extends SourceVeille {
  etat: 'stable' | 'modifie' | 'premier_controle' | 'indisponible';
  controle: string;
  dernierSucces: string | null;
  empreinteReference: string | null;
  empreinteActuelle: string | null;
  code: number | null;
}
export interface SuiviPartenaire {
  statut: StatutPartenaire;
  date: string;
}
export interface RevenuManuel {
  slug: string;
  mois: string;
  valide: number;
  paye: number;
  attente: number;
  date: string;
}
export type EtatConnecteur = 'non_configure' | 'ok' | 'erreur';
export interface GscRapport {
  etat: EtatConnecteur;
  debut: string | null;
  fin: string | null;
  pages: { page: string; clics: number; impressions: number; ctr: number; position: number }[];
}
export interface AwinRapport {
  etat: EtatConnecteur;
  debut: string | null;
  fin: string | null;
  relations: { id: number; nom: string; relation: string }[];
  transactions: { statut: string; devise: string; nombre: number; commission: number }[];
}
export interface RapportAutopilot {
  version: 1;
  genere: string;
  registre: {
    publie: string;
    observe: string | null;
    definitives: number;
    attente: number;
    etat: 'stable' | 'a_actualiser' | 'indisponible';
  };
  sources: EtatSource[];
  gsc: GscRapport;
  awin: AwinRapport;
}
export interface EtatAutopilot {
  rapport: RapportAutopilot | null;
  partenaires: Partenaire[];
  suivi: Record<string, SuiviPartenaire>;
  revenus: RevenuManuel[];
}
export interface Action {
  niveau: 'prioritaire' | 'normal';
  titre: string;
  detail: string;
  lien?: string;
}
/** Rotation quotidienne bornée. */
export function lotSources<T>(sources: readonly T[], date: Date, taille = 6): T[] {
  if (sources.length <= taille) return [...sources];
  const debut = (Math.floor(date.getTime() / 86400000) * taille) % sources.length;
  return Array.from({ length: taille }, (_, i) => sources[(debut + i) % sources.length]!);
}
export function opportunites(
  etat: EtatAutopilot,
  mesures: { outil: string; clics: number }[] = [],
  liensActifs: string[] = [],
): Action[] {
  const r = etat.rapport,
    actions: Action[] = [];
  if (!r)
    actions.push({
      niveau: 'prioritaire',
      titre: 'Premier rapport de veille attendu',
      detail: 'Aucune mesure externe revendiquée avant le premier passage.',
    });
  else {
    if (r.registre.etat !== 'stable')
      actions.push({
        niveau: 'prioritaire',
        titre: 'Contrôler le registre DGFiP',
        detail:
          r.registre.etat === 'a_actualiser'
            ? `Publication du ${r.registre.observe} plus récente que celle du site (${r.registre.publie}).`
            : 'Date officielle non lisible ; conserver le dernier relevé validé.',
        lien: 'https://www.impots.gouv.fr/je-consulte-la-liste-des-plateformes-agreees',
      });
    for (const s of r.sources.filter((s) => s.etat === 'modifie'))
      actions.push({
        niveau: 'prioritaire',
        titre: `Relire : ${s.nom}`,
        detail: 'Source modifiée depuis la référence ; ne pas déduire automatiquement un tarif.',
        lien: s.url,
      });
    for (const s of r.sources.filter((s) => s.etat === 'indisponible'))
      actions.push({
        niveau: 'normal',
        titre: `Source indisponible : ${s.nom}`,
        detail: 'Contrôler au prochain passage ; aucune modification des données publiées.',
        lien: s.url,
      });
    if (r.gsc.etat === 'ok')
      for (const p of r.gsc.pages
        .filter((p) => p.impressions >= 100 && p.position >= 4 && p.position <= 20 && p.ctr < 0.02)
        .sort((a, b) => b.impressions - a.impressions)
        .slice(0, 8))
        actions.push({
          niveau: 'normal',
          titre: 'SEO : améliorer une page exposée',
          detail: `${p.impressions} impressions, CTR ${(p.ctr * 100).toFixed(1)} % sur la période. Tester un titre et des réponses plus utiles.`,
          lien: p.page,
        });
  }
  const pistes = etat.partenaires.filter(
    (p) =>
      p.url &&
      p.priorite !== 'recherche' &&
      (!etat.suivi[p.slug] ||
        ['a_etudier', 'a_candidater', 'refuse', 'relance'].includes(etat.suivi[p.slug]!.statut)) &&
      !liensActifs.includes(p.slug),
  );
  for (const p of pistes
    .sort(
      (a, b) =>
        Number(b.priorite === 'direct') - Number(a.priorite === 'direct') ||
        (mesures.find((m) => m.outil === b.slug)?.clics ?? 0) -
          (mesures.find((m) => m.outil === a.slug)?.clics ?? 0),
    )
    .slice(0, 6)) {
    const c = mesures.find((m) => m.outil === p.slug)?.clics;
    actions.push({
      niveau: 'normal',
      titre: `Partenaire : ${p.nom}`,
      detail: `${p.programme}. ${c === undefined ? 'Trafic non mesuré.' : `${c} clic(s) sur 30 jours.`} Vérifier conditions et préparer la candidature, sans envoi automatique.`,
      ...(p.url ? { lien: p.url } : {}),
    });
  }
  return actions;
}
export const MOIS = /^20\d{2}-(0[1-9]|1[0-2])$/;
export function estStatutPartenaire(v: unknown): v is StatutPartenaire {
  return typeof v === 'string' && Object.hasOwn(STATUTS_PARTENAIRE, v);
}
