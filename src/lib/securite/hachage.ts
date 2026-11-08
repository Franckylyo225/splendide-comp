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
 *  Assez pour repérer une ferme de clics, pas assez pour suivre une personne.
 *  Le résultat doit toujours être une adresse valide pour PostgreSQL : une
 *  troncature naïve d'IPv6 produit des formes refusées par le type `inet`. */
export function tronquerIp(ip: string | null | undefined): string | null {
  if (!ip) return null;

  let propre = ip.split(',')[0].trim().replace(/%.*$/, '');
  if (propre.startsWith('[')) propre = propre.replace(/^\[|\]$/g, '');
  if (!propre) return null;

  // IPv4 encapsulée dans IPv6 (« ::ffff:127.0.0.1 »), forme courante en local
  // et derrière certains mandataires : on la traite comme de l'IPv4.
  const encapsulee = propre.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i);
  if (encapsulee) propre = encapsulee[1];

  if (!propre.includes(':')) {
    const octets = propre.split('.');
    if (octets.length !== 4 || octets.some((o) => !/^\d{1,3}$/.test(o))) return null;
    return `${octets[0]}.${octets[1]}.${octets[2]}.0`;
  }

  const groupes = etendreIpv6(propre);
  if (!groupes) return null;
  const trois = groupes.slice(0, 3);
  return trois.every((g) => /^0+$/.test(g)) ? '::' : `${trois.join(':')}::`;
}

/** Développe la notation compressée « :: » en huit groupes. */
function etendreIpv6(adresse: string): string[] | null {
  const parties = adresse.split('::');
  if (parties.length > 2) return null;

  const gauche = parties[0] ? parties[0].split(':') : [];
  const droite = parties[1] !== undefined && parties[1] ? parties[1].split(':') : [];

  if (parties.length === 1) return gauche.length === 8 ? gauche : null;

  const manquants = 8 - gauche.length - droite.length;
  if (manquants < 0) return null;
  return [...gauche, ...Array(manquants).fill('0'), ...droite];
}
