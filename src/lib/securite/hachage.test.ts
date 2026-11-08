import { describe, expect, it } from 'vitest';
import { codeCorrespond, genererCodeOtp, hacherCode, hacherTelephone, tronquerIp } from './hachage';

describe('hacherTelephone', () => {
  it('reconnaît deux fois le même numéro', () => {
    expect(hacherTelephone('+2250707123456')).toBe(hacherTelephone('+2250707123456'));
  });

  it('distingue deux numéros voisins', () => {
    expect(hacherTelephone('+2250707123456')).not.toBe(hacherTelephone('+2250707123457'));
  });

  it('ne laisse rien deviner du numéro', () => {
    const h = hacherTelephone('+2250707123456');
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(h).not.toContain('0707');
  });
});

describe('code à usage unique', () => {
  it('fait toujours six chiffres', () => {
    for (let i = 0; i < 200; i++) expect(genererCodeOtp()).toMatch(/^\d{6}$/);
  });

  it('est vérifié sans jamais être stocké en clair', () => {
    const demande = 'd1e2';
    const code = '042391';
    const hash = hacherCode(code, demande);
    expect(hash).not.toContain(code);
    expect(codeCorrespond(code, demande, hash)).toBe(true);
    expect(codeCorrespond('042392', demande, hash)).toBe(false);
  });

  it('lie le code à sa demande : un code volé ne sert pas ailleurs', () => {
    const hash = hacherCode('123456', 'demande-a');
    expect(codeCorrespond('123456', 'demande-b', hash)).toBe(false);
  });
});

describe('tronquerIp', () => {
  it('garde le /24 en IPv4', () => {
    expect(tronquerIp('41.207.185.42')).toBe('41.207.185.0');
  });

  it('garde le /48 en IPv6', () => {
    expect(tronquerIp('2001:0db8:85a3:0000:0000:8a2e:0370:7334')).toBe('2001:0db8:85a3::');
  });

  it('prend la première adresse d’une chaîne de mandataires', () => {
    expect(tronquerIp('41.207.185.42, 10.0.0.1')).toBe('41.207.185.0');
  });

  it('traite l’IPv4 encapsulée dans IPv6, courante en local et derrière un mandataire', () => {
    expect(tronquerIp('::ffff:127.0.0.1')).toBe('127.0.0.0');
    expect(tronquerIp('::ffff:41.207.185.42')).toBe('41.207.185.0');
  });

  it('rend une adresse valide même pour la boucle locale IPv6', () => {
    expect(tronquerIp('::1')).toBe('::');
  });

  it('développe la notation compressée', () => {
    expect(tronquerIp('2001:db8::8a2e:370:7334')).toBe('2001:db8:0::');
  });

  it('rend nul sur une entrée inutilisable', () => {
    expect(tronquerIp(null)).toBeNull();
    expect(tronquerIp('inconnue')).toBeNull();
  });
});
