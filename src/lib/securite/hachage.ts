/** Ce module ne porte plus qu'une chose : la troncature des adresses IP.
 *
 *  Le hachage des numéros de téléphone, la génération et la vérification des
 *  codes à usage unique en sont partis avec la vérification par téléphone :
 *  le vote se fait en un clic, par appareil. Aucun numéro de votante n'est plus
 *  collecté, donc il n'y a plus rien à hacher. */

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
