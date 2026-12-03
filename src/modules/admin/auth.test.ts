import { describe, expect, it } from 'vitest';
import * as OTPAuth from 'otpauth';
import {
  codeTotpCorrect,
  deuxFacteursManquant,
  exigeDeuxFacteurs,
  genererSecretTotp,
  hacherMotDePasse,
  motDePasseCorrect,
  urlTotp,
} from './auth';

describe('mot de passe', () => {
  it('ne stocke jamais le mot de passe en clair et le vérifie', async () => {
    const empreinte = await hacherMotDePasse('un-mot-de-passe-solide');
    expect(empreinte).not.toContain('un-mot-de-passe-solide');
    expect(empreinte.startsWith('$argon2')).toBe(true);
    expect(await motDePasseCorrect('un-mot-de-passe-solide', empreinte)).toBe(true);
    expect(await motDePasseCorrect('autre-chose', empreinte)).toBe(false);
  });

  it('refuse une empreinte invalide sans lever d’exception', async () => {
    expect(await motDePasseCorrect('peu importe', 'a-definir-lot-5')).toBe(false);
  });
});

describe('second facteur', () => {
  it('accepte le code courant', () => {
    const secret = genererSecretTotp();
    const code = new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(secret) }).generate();
    expect(codeTotpCorrect(secret, code)).toBe(true);
  });

  it('tolère les espaces de saisie', () => {
    const secret = genererSecretTotp();
    const code = new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(secret) }).generate();
    expect(codeTotpCorrect(secret, `${code.slice(0, 3)} ${code.slice(3)}`)).toBe(true);
  });

  it('refuse un code faux', () => {
    expect(codeTotpCorrect(genererSecretTotp(), '000000')).toBe(false);
  });

  it('produit une URL d’enrôlement lisible par une application d’authentification', () => {
    const url = urlTotp(genererSecretTotp(), 'admin@goulico.ci');
    expect(url.startsWith('otpauth://totp/')).toBe(true);
    expect(decodeURIComponent(url)).toContain('Splendide Compétition');
  });
});

describe('second facteur attendu de tous les comptes', () => {
  it('le réclame dès qu’un compte ne l’a pas', () => {
    // Il n'y a plus de rôle « sans pouvoir » : tout compte peut ouvrir, fermer
    // et invalider des votes, donc tout compte doit porter un second facteur.
    expect(deuxFacteursManquant({ deuxFacteursActif: false })).toBe(true);
    expect(deuxFacteursManquant({ deuxFacteursActif: true })).toBe(false);
  });

  it('ne l’exige à la connexion que s’il est posé et prêt', () => {
    // Un compte marqué actif mais sans clé enregistrée ne doit pas se
    // retrouver enfermé dehors.
    expect(
      exigeDeuxFacteurs({ role: 'admin', deuxFacteursActif: true, deuxFacteursSecret: 'XXXX' }),
    ).toBe(true);
    expect(
      exigeDeuxFacteurs({ role: 'admin', deuxFacteursActif: true, deuxFacteursSecret: null }),
    ).toBe(false);
    expect(
      exigeDeuxFacteurs({ role: 'admin', deuxFacteursActif: false, deuxFacteursSecret: 'XXXX' }),
    ).toBe(false);
  });
});
