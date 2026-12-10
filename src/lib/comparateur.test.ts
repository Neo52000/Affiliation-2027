import { describe, it, expect } from 'vitest';
import {
  faitsComparateur,
  lienComparateur,
  lienDepuisFiche,
  selectionComparateur,
} from './comparateur';
import { outilSchema } from './schemas';
import axonaut from '../content/outils/axonaut.json';
import dougs from '../content/outils/dougs.json';
const connus = ['tiime', 'dougs', 'axonaut', 'dext', 'abby'];
describe('comparateur personnalisé', () => {
  it('rejette slugs inconnus, doublons et choix vides, et plafonne à quatre', () => {
    expect(selectionComparateur(['<script>', 'dext', 'dext'], connus)).toEqual([
      'tiime',
      'dougs',
      'axonaut',
    ]);
    expect(
      selectionComparateur(['abby', 'dext', 'dext', 'x', 'dougs', 'tiime', 'axonaut'], connus),
    ).toEqual(['abby', 'dext', 'dougs', 'tiime']);
    expect(selectionComparateur(['abby', 'dext'], connus)).toEqual(['abby', 'dext']);
  });
  it('utilise exclusivement les slugs pour un lien de sélection', () => {
    expect(lienComparateur(['abby', 'dext'])).toBe('/outils/comparateur?outils=abby%2Cdext');
    expect(lienDepuisFiche('dext', connus)).toBe('/outils/comparateur?outils=dext%2Ctiime%2Cdougs');
  });
  it('ne confond pas absence de prix relevé et un prix nul, conserve les sources', () => {
    const a = faitsComparateur(outilSchema.parse(axonaut));
    expect(a.prix?.montant).toBeGreaterThan(0);
    expect(a.prix?.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(a.prix?.source).toMatch(/^https:\/\//);
    expect(faitsComparateur(outilSchema.parse(dougs)).prix).toBeNull();
  });
});
