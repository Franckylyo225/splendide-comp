import { describe, expect, it } from 'vitest';
import { tronquerIp } from './hachage';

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
