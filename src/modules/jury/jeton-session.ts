import { SignJWT, jwtVerify } from 'jose';

/** Partie « jeton » de la session jury, sans dépendance à Node : ce fichier
 *  est importé par le middleware, qui tourne sur l'environnement Edge.
 *  Tout ce qui utilise `node:crypto` reste dans `session.ts`. */

export const COOKIE_JURY = 'sp_jury';

/** Deux heures d'inactivité, repoussées à chaque page vue. */
export const INACTIVITE_SECONDES = 2 * 3600;

export type SessionJure = { jureId: string; editionId: string };

function cle(secret: string) {
  return new TextEncoder().encode(secret);
}

export async function signerSession(session: SessionJure, secret: string): Promise<string> {
  return new SignJWT({ ...session })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${INACTIVITE_SECONDES}s`)
    .sign(cle(secret));
}

export async function verifierSession(
  jeton: string | undefined,
  secret: string,
): Promise<SessionJure | null> {
  if (!jeton) return null;
  try {
    const { payload } = await jwtVerify(jeton, cle(secret));
    return { jureId: String(payload.jureId), editionId: String(payload.editionId) };
  } catch {
    return null;
  }
}

export function optionsCookieJury(production: boolean) {
  return {
    httpOnly: true,
    secure: production,
    sameSite: 'lax' as const,
    path: '/jury',
    maxAge: INACTIVITE_SECONDES,
  };
}
