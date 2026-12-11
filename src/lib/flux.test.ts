import { describe, it, expect } from 'vitest';
import { analyserFlux, type SaisieFlux } from './flux';
const fr: SaisieFlux = {
  assujettissement: 'assujetti',
  nature: 'dans-champ',
  client: 'b2b-fr',
  paiement: 'attendu',
};
const etats = (s: Partial<SaisieFlux> = {}) =>
  Object.values(analyserFlux({ ...fr, ...s })).map((v) => v.etat);
describe('repères de flux fondés sur les réponses confirmées', () => {
  it('ne détermine jamais un assujettissement à partir de la forme juridique', () => {
    expect(etats({ assujettissement: 'inconnu' })).toEqual([
      'confirmer',
      'confirmer',
      'confirmer',
      'confirmer',
    ]);
    expect(etats({ assujettissement: 'non-assujetti' })).toEqual(['non', 'non', 'non', 'non']);
  });
  it('distingue réception et opérations exonérées/dispensées', () => {
    expect(etats({ nature: 'exoneree-261' })).toEqual(['oui', 'non', 'non', 'non']);
    expect(etats({ nature: 'inconnu' })).toEqual(['oui', 'confirmer', 'confirmer', 'confirmer']);
  });
  it('ne déclare pas deux fois le flux B2B domestique', () => {
    expect(etats()).toEqual(['oui', 'oui', 'non', 'oui']);
    expect(etats({ paiement: 'hors' })).toEqual(['oui', 'oui', 'non', 'non']);
  });
  it('traite une vente B2C et son paiement séparément', () => {
    expect(etats({ client: 'non-assujetti', paiement: 'inconnu' })).toEqual([
      'oui',
      'non',
      'oui',
      'confirmer',
    ]);
    expect(etats({ client: 'non-assujetti', paiement: 'attendu' })).toEqual([
      'oui',
      'non',
      'oui',
      'oui',
    ]);
  });
  it('ne tranche pas le secteur public et la territorialité internationale', () => {
    expect(etats({ client: 'autre' })).toEqual(['oui', 'confirmer', 'confirmer', 'confirmer']);
    expect(etats({ client: 'autre', nature: 'exoneree-261' })).toEqual([
      'oui',
      'confirmer',
      'confirmer',
      'confirmer',
    ]);
    expect(etats({ client: 'b2b-etranger' })).toEqual(['oui', 'non', 'confirmer', 'confirmer']);
  });
  it('chaque repère apporte un motif et une source DGFiP', () => {
    for (const v of Object.values(analyserFlux(fr))) {
      expect(v.motif.length).toBeGreaterThan(20);
      expect(new URL(v.source).hostname).toBe('www.impots.gouv.fr');
    }
  });
});
