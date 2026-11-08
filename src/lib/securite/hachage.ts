import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { env } from '@/lib/env';

/** Le numéro d'un votant n'est jamais stocké en clair (brief §14.2).
 *  On en garde un HMAC-SHA-256 salé par un secret serveur : deux votes du même
 *  numéro se reconnaissent, mais la base volée ne livre aucun numéro.
 *
 *  Le secret ne doit jamais changer en cours d'édition : tous les votes déjà
 *  enregistrés deviendraient incomparables avec les suivants. */
export function hacherTelephone(e164: string): string {
  return createHmac('sha256', env.PHONE_HASH_SECRET).update(e164.trim()).digest('hex');
}

/** Code à usage unique : 6 chiffres, tirage cryptographique.
 *  Les codes commençant par 0 sont conservés — l'uniformité du tirage compte
 *  plus que l'esthétique. */
export function genererCodeOtp(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, '0');
}

/** Le code n'est pas stocké en clair non plus : la base ne doit pas permettre
 *  de voter à la place de quelqu'un. */
export function hacherCode(code: string, demandeId: string): string {
  return createHmac('sha256', env.SESSION_SECRET).update(`${demandeId}:${code}`).digest('hex');
}

/** Comparaison à temps constant, pour ne pas donner d'indice par la durée. */
export function codeCorrespond(code: string, demandeId: string, hashAttendu: string): boolean {
  const calcule = Buffer.from(hacherCode(code, demandeId), 'utf8');
  const attendu = Buffer.from(hashAttendu, 'utf8');
  if (calcule.length !== attendu.length) return false;
  return timingSafeEqual(calcule, attendu);
}

/** Les adresses IP sont conservées tronquées : /24 en IPv4, /48 en IPv6.
 *  Assez pour repérer une ferme de clics, pas assez pour suivre une personne. */
export function tronquerIp(ip: string | null | undefined): string | null {
  if (!ip) return null;
  const propre = ip.split(',')[0].trim();
  if (propre.includes(':')) {
    const blocs = propre.split(':');
    return blocs.slice(0, 3).join(':') + '::';
  }
  const octets = propre.split('.');
  if (octets.length !== 4) return null;
  return `${octets[0]}.${octets[1]}.${octets[2]}.0`;
}
