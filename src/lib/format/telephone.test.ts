import { describe, expect, it } from 'vitest';
import { formaterNumeroCi, normaliserNumero } from './telephone';

function e164(saisie: string) {
  const r = normaliserNumero(saisie);
  return r.ok ? r.numero.e164 : `erreur:${r.erreur}`;
}

describe('normaliserNumero', () => {
  it('accepte un numéro ivoirien saisi avec des espaces', () => {
    expect(e164('07 07 12 34 56')).toBe('+2250707123456');
  });

  it('accepte les formes internationales', () => {
    expect(e164('+225 0707123456')).toBe('+2250707123456');
    expect(e164('00225 0707123456')).toBe('+2250707123456');
  });

  it('accepte les trois opérateurs mobiles', () => {
    for (const p of ['01', '05', '07']) {
      expect(e164(`${p}07123456`)).toBe(`+225${p}07123456`);
    }
  });

  it('refuse un fixe ivoirien : il ne peut pas recevoir le code', () => {
    expect(e164('27 20 12 34 56')).toBe('erreur:pas_un_mobile_ci');
  });

  it('refuse un numéro ivoirien qui n’a pas 10 chiffres', () => {
    expect(e164('0707123')).toBe('erreur:longueur_ci_invalide');
    expect(e164('07071234567')).toBe('erreur:longueur_ci_invalide');
  });

  it('accepte la diaspora autorisée', () => {
    expect(e164('+33 6 12 34 56 78')).toBe('+33612345678');
    expect(e164('+1 514 555 0199')).toBe('+15145550199');
  });

  it('choisit l’indicatif le plus long : +212 n’est pas lu comme +21', () => {
    expect(e164('+212612345678')).toBe('+212612345678');
  });

  it('refuse un indicatif hors de la liste, avant tout envoi payant', () => {
    expect(e164('+86 138 0013 8000')).toBe('erreur:indicatif_inconnu');
  });

  it('refuse les lettres', () => {
    expect(e164('07O7123456')).toBe('erreur:caracteres_invalides');
  });

  it('refuse une saisie vide', () => {
    expect(e164('   ')).toBe('erreur:vide');
  });

  it('expose les quatre derniers chiffres pour le support', () => {
    const r = normaliserNumero('0707123456');
    expect(r.ok && r.numero.quatreDerniers).toBe('3456');
  });

  it('respecte une liste d’indicatifs restreinte à la Côte d’Ivoire', () => {
    const r = normaliserNumero('+33612345678', '225', ['225']);
    expect(r.ok).toBe(false);
  });
});

describe('formaterNumeroCi', () => {
  it('groupe par deux chiffres', () => {
    expect(formaterNumeroCi('0707123456')).toBe('07 07 12 34 56');
  });
});
