import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { outilSchema } from './schemas';
import { faitsQuiz } from './quiz-outils';
import { recommander } from './quiz';
import { coutFonction } from './tarifs';
import abby from '../content/outils/abby.json';
import metier from '../content/metiers/libraire-papetier.json';
const dir = new URL('../content/outils/', import.meta.url).pathname;
const outils = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => faitsQuiz(outilSchema.parse(JSON.parse(readFileSync(join(dir, f), 'utf8')))));
describe('catalogue étendu', () => {
  it('indique la formule Abby Plus pour un profil qui demande un compte professionnel', () => {
    const fiche = outilSchema.parse(abby);
    const r = recommander(
      {
        metierSlug: null,
        statut: 'micro',
        facturesParMois: 'moins-10',
        besoinComptePro: true,
        expertComptable: false,
      },
      [faitsQuiz(fiche)],
      {},
    );
    expect(r.recommande?.slug).toBe('abby');
    expect(r.recommande?.justification).toContain('compte professionnel à partir de l’offre Plus');
    expect(coutFonction(fiche, 'compte_pro')).toEqual({ montant: 180, base: 'HT', offre: 'Plus' });
  });

  it('une société à fort volume et export indispensable ne reçoit pas Abby par simple héritage', () => {
    const r = recommander(
      {
        metierSlug: metier.slug,
        statut: 'societe',
        facturesParMois: 'plus-50',
        besoinComptePro: false,
        expertComptable: true,
        indispensables: ['export_comptable'],
      },
      outils,
      { [metier.slug]: metier.outils_recommandes.map((o) => o.slug) },
    );
    expect(r.recommande).not.toBeNull();
    expect(r.recommande?.slug).not.toBe('abby');
    expect(r.exAequo.every((o) => o.slug !== 'abby')).toBe(true);
    expect(r.recommande?.raisons).toContain('l’export comptable (vérifié)');
  });
  it('inscription Cegid conditionnelle', () => {
    expect(outils.find((o) => o.slug === 'axonaut')?.comptePro).toBe(true);
    const r = recommander(
      {
        metierSlug: null,
        statut: 'societe',
        facturesParMois: 'plus-50',
        besoinComptePro: false,
        expertComptable: false,
      },
      outils,
      {},
    );
    expect(r.aEtudier.some((o) => o.slug === 'cegid')).toBe(true);
    expect([
      r.recommande?.slug,
      ...r.alternatives.map((x) => x.slug),
      ...r.exAequo.map((x) => x.slug),
    ]).not.toContain('cegid');
  });
});

describe('preuve du périmètre dans les explications', () => {
  it('ne présente jamais les trois flux comme documentés quand une preuve manque', () => {
    const exemple = {
      slug: 'exemple',
      nom: 'Exemple',
      plateformeAgreee: true,
      comptePro: false,
      compta: false,
      lienExpertComptable: false,
      cibles: ['TPE'],
      fonctionsPA: { emission: true, reception: true, eReporting: null },
    };
    const profil = {
      metierSlug: null,
      statut: 'societe' as const,
      facturesParMois: '10-50' as const,
      besoinComptePro: false,
      expertComptable: false,
    };
    const r = recommander(profil, [exemple], {});
    expect(r.recommande).toBeNull();
    expect(r.aEtudier[0]?.justification).toContain('périmètre des flux à confirmer');
    expect(r.aEtudier[0]?.justification).not.toContain('e-reporting documentés');
    const confirme = recommander(
      profil,
      [{ ...exemple, fonctionsPA: { emission: true, reception: true, eReporting: true } }],
      {},
    );
    expect(confirme.recommande?.justification).toContain('e-reporting documentés');
  });
});
