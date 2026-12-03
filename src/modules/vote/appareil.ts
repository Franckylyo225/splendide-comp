import { SignJWT, jwtVerify } from 'jose';

/** L'identité d'appareil qui porte la règle « un vote par appareil et par jour ».
 *
 *  C'est un identifiant **fabriqué et signé par le serveur**, posé en cookie au
 *  premier passage. Le votant peut l'effacer — et repartir avec un appareil
 *  neuf — mais il ne peut pas en forger un, ni en deviner celui d'une autre
 *  personne. C'est la différence entre un cookie signé et un cookie ordinaire,
 *  et c'est ce qui permet à la **base** de porter l'unicité, par l'index
 *  partiel `votes_unicite`, au lieu de la confier à du code applicatif.
 *
 *  Pourquoi pas l'IP : chez un opérateur mobile ivoirien, des milliers
 *  d'abonnés sortent par la même adresse. Une voix par IP et par jour privait
 *  de vote toutes les votantes du même réseau sauf la première. L'IP reste,
 *  mais en plafond (`editions.plafond_votes_par_ip_jour`).
 *
 *  Pas de dépendance à Node : ce fichier est importé par le middleware, qui
 *  tourne sur Edge. `jose` et `crypto.randomUUID()`, rien d'autre.
 */

export const COOKIE_APPAREIL = 'sp_appareil';

/** Treize mois : plus long qu'une édition, pour qu'un appareil reconnu d'une
 *  année sur l'autre ne redevienne pas anonyme au milieu du vote. */
export const DUREE_APPAREIL_SECONDES = 400 * 24 * 3600;

/** L'en-tête par lequel le middleware transmet l'appareil au rendu. Il ne vient
 *  jamais du client : le middleware l'écrase à chaque requête. */
export const ENTETE_APPAREIL = 'x-sp-appareil';

/** Et celui qui dit si cet appareil a été **présenté par le client** — cookie
 *  valide reçu — ou **fabriqué à l'instant** parce qu'il n'y en avait pas.
 *
 *  La distinction est ce qui tient le vote. Sans elle, un client qui n'envoie
 *  aucun cookie reçoit un appareil neuf à chaque requête et vote sans limite :
 *  c'est exactement ce que fait un script, et un captcha n'y changerait rien
 *  puisque le vote doit aussi fonctionner sans JavaScript.
 *
 *  Exiger un appareil **reconnu** oblige à conserver le cookie. Et dès qu'il
 *  est conservé, l'appareil est stable : l'index `votes_unicite` ne laisse
 *  qu'une voix par catégorie et par jour.
 *
 *  Une vraie votante n'est jamais gênée : elle charge la fiche avant de
 *  cliquer, et c'est ce chargement qui pose le cookie. */
export const ENTETE_APPAREIL_CONNU = 'x-sp-appareil-connu';

function cle(secret: string) {
  return new TextEncoder().encode(secret);
}

export function nouvelAppareil(): string {
  return crypto.randomUUID();
}

export async function signerAppareil(appareil: string, secret: string): Promise<string> {
  return new SignJWT({ appareil })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${DUREE_APPAREIL_SECONDES}s`)
    .sign(cle(secret));
}

export async function verifierAppareil(
  jeton: string | undefined,
  secret: string,
): Promise<string | null> {
  if (!jeton) return null;
  try {
    const { payload } = await jwtVerify(jeton, cle(secret));
    const appareil = payload.appareil;
    return typeof appareil === 'string' && appareil.length > 0 ? appareil : null;
  } catch {
    // Cookie expiré ou falsifié : on repart sur un appareil neuf.
    return null;
  }
}

export function optionsCookieAppareil(production: boolean) {
  return {
    httpOnly: true,
    secure: production,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: DUREE_APPAREIL_SECONDES,
  };
}
