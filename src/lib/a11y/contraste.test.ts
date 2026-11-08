import { describe, expect, it } from 'vitest';
import { contraste, convientAuTexte, niveau } from './contraste';

const T = {
  rose500: '#E6007E',
  rose600: '#C20068',
  rose300: '#FF4DA6',
  nuit900: '#0B1A22',
  noir: '#111111',
  gris600: '#5B6B73',
  blanc: '#FFFFFF',
};

/** Ces assertions gardent les règles de couleur du design system (brief §10.1).
 *  Si un token change et casse une règle, c'est ici que ça doit échouer. */
describe('contrastes du design system', () => {
  it('le rose signature est tout juste au seuil AA sur blanc : réservé aux aplats et au texte large', () => {
    const r = contraste(T.rose500, T.blanc);
    expect(r).toBeGreaterThanOrEqual(4.5);
    expect(r).toBeLessThan(4.6);
  });

  it('le rose du texte sur blanc est confortablement AA', () => {
    expect(contraste(T.rose600, T.blanc)).toBeCloseTo(6.01, 1);
    expect(niveau(contraste(T.rose600, T.blanc))).toBe('AA');
  });

  it('le rose signature ne convient pas au texte sur fond nuit : c’est le rôle de rose-300', () => {
    expect(convientAuTexte(T.rose500, T.nuit900)).toBe(false);
    expect(convientAuTexte(T.rose300, T.nuit900)).toBe(true);
    expect(contraste(T.rose300, T.nuit900)).toBeCloseTo(5.79, 1);
  });

  it('le blanc sur fond nuit est excellent', () => {
    expect(niveau(contraste(T.blanc, T.nuit900))).toBe('AAA');
  });

  it('le texte principal et le texte secondaire passent AA sur blanc', () => {
    expect(convientAuTexte(T.noir, T.blanc)).toBe(true);
    expect(convientAuTexte(T.gris600, T.blanc)).toBe(true);
  });

  it('le bouton Voter — texte blanc sur rose-500 — est lisible en 18 px gras', () => {
    expect(niveau(contraste(T.blanc, T.rose500))).toBe('AA');
  });
});
