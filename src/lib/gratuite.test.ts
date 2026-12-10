import { describe, it, expect } from 'vitest';
import { outilSchema, couvertureGratuiteSchema } from './schemas';
import type { Outil } from './schemas';
import {
  couvertureGratuiteComplete,
  etatGratuit,
  offresGratuites,
  CRITERES_GRATUITS,
} from './gratuite';
import abby from '../content/outils/abby.json';
import b2brouter from '../content/outils/b2brouter.json';
import dougs from '../content/outils/dougs.json';
import indy from '../content/outils/indy.json';
import macompta from '../content/outils/macompta.json';
import pennylane from '../content/outils/pennylane.json';
import qonto from '../content/outils/qonto.json';
import axonaut from '../content/outils/axonaut.json';
import dext from '../content/outils/dext.json';
const outils = Object.values(
  import.meta.glob('../content/outils/*.json', { eager: true, import: 'default' }),
).map((o) => outilSchema.parse(o));
const parse = (d: unknown): Outil => outilSchema.parse(d);

describe('périmètre réel des offres gratuites', () => {
  it('ne déduit ni couverture ni prix de la seule immatriculation', () => {
    const a = parse(abby);
    const incomplet = { ...a, offre_gratuite: { valeur: true, limites: null } };
    expect(etatGratuit(incomplet, 'reception')).toBe('inconnu');
    expect(couvertureGratuiteComplete(incomplet)).toBe(false);
  });
  it('réserve le périmètre complet aux quatre preuves présentes', () => {
    expect(couvertureGratuiteComplete(parse(dougs))).toBe(true);
    expect(couvertureGratuiteComplete(parse(abby))).toBe(true);
    expect(couvertureGratuiteComplete(parse(indy))).toBe(false);
    expect(couvertureGratuiteComplete(parse(qonto))).toBe(false);
    expect(couvertureGratuiteComplete(parse(b2brouter))).toBe(false);
    expect(etatGratuit(parse(b2brouter), 'designation')).toBe('non_inclus');
    expect(etatGratuit(parse(indy), 'e_reporting')).toBe('annonce');
    expect(etatGratuit(parse(macompta), 'emission')).toBe('annonce');
    expect(etatGratuit(parse(qonto), 'e_reporting')).toBe('partiel');
    expect(etatGratuit(parse(dext), 'e_reporting')).toBe('inconnu');
  });
  it('exclut un essai seul et une offre dont les sources se contredisent', () => {
    expect(
      offresGratuites([parse(axonaut), parse(pennylane), parse(dext)]).map((o) => o.slug),
    ).toEqual(['dext']);
    expect(etatGratuit(parse(pennylane), 'reception')).toBe('inconnu');
  });
  it('impose une date et une source pour chaque preuve et une offre réellement gratuite', () => {
    expect(
      couvertureGratuiteSchema.safeParse({ offre: 'Test', emission: { etat: 'inclus' } }).success,
    ).toBe(false);
    expect(
      outilSchema.safeParse({ ...abby, offre_gratuite: { ...abby.offre_gratuite, valeur: false } })
        .success,
    ).toBe(false);
    for (const o of outils) {
      const c = o.offre_gratuite?.couverture_pa;
      if (!c) continue;
      expect(c.date_releve).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      for (const { cle } of CRITERES_GRATUITS) {
        const p = c[cle];
        if (p)
          expect(
            o.sources.some((s) => s.url === p.source),
            o.slug + '/' + cle,
          ).toBe(true);
      }
    }
  });
});
