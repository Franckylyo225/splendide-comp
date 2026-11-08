import { describe, expect, it } from 'vitest';
import * as OTPAuth from 'otpauth';
import {
  ROLES_AVEC_DEUX_FACTEURS,
  aLeDroit,
  codeTotpCorrect,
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

describe('droits', () => {
  it('seul le super-admin configure une édition et publie les résultats', () => {
    expect(aLeDroit('super_admin', 'configurerEdition')).toBe(true);
    expect(aLeDroit('editeur', 'configurerEdition')).toBe(false);
    expect(aLeDroit('moderateur', 'publierResultats')).toBe(false);
  });

  it('le modérateur invalide des votes, l’éditeur non', () => {
    expect(aLeDroit('moderateur', 'invaliderVotes')).toBe(true);
    expect(aLeDroit('editeur', 'invaliderVotes')).toBe(false);
  });

  it('l’éditeur gère les candidates et les contenus', () => {
    expect(aLeDroit('editeur', 'gererCandidates')).toBe(true);
    expect(aLeDroit('editeur', 'gererContenus')).toBe(true);
  });

  it('les rôles qui touchent aux votes exigent un second facteur', () => {
    expect(ROLES_AVEC_DEUX_FACTEURS).toContain('super_admin');
    expect(ROLES_AVEC_DEUX_FACTEURS).toContain('moderateur');
    expect(ROLES_AVEC_DEUX_FACTEURS).not.toContain('editeur');
  });
});
