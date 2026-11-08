import { SignJWT, jwtVerify } from 'jose';

/** Partie « jeton » de la session administrateur, sans dépendance à Node :
 *  importée par le middleware, qui tourne sur l'environnement Edge. */

export const COOKIE_ADMIN = 'sp_admin';

/** Huit heures, renouvelées à chaque page vue. */
export const DUREE_SESSION_SECONDES = 8 * 3600;

export type SessionAdmin = { utilisateurId: string; role: string; nom: string };

function cle(secret: string) {
  return new TextEncoder().encode(secret);
}

export async function signerSessionAdmin(session: SessionAdmin, secret: string): Promise<string> {
  return new SignJWT({ ...session })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${DUREE_SESSION_SECONDES}s`)
    .sign(cle(secret));
}

export async function verifierSessionAdmin(
  jeton: string | undefined,
  secret: string,
): Promise<SessionAdmin | null> {
  if (!jeton) return null;
  try {
    const { payload } = await jwtVerify(jeton, cle(secret));
    return {
      utilisateurId: String(payload.utilisateurId),
      role: String(payload.role),
      nom: String(payload.nom),
    };
  } catch {
    return null;
  }
}

export function optionsCookieAdmin(production: boolean) {
  return {
    httpOnly: true,
    secure: production,
    sameSite: 'lax' as const,
    path: '/admin',
    maxAge: DUREE_SESSION_SECONDES,
  };
}

/** Pré-session entre le mot de passe et le second facteur : cinq minutes,
 *  juste de quoi saisir six chiffres. */
export const COOKIE_PRE_ADMIN = 'sp_admin_2fa';
export const DUREE_PRE_SESSION_SECONDES = 300;

export async function signerPreSession(utilisateurId: string, secret: string): Promise<string> {
  return new SignJWT({ utilisateurId, etape: '2fa' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${DUREE_PRE_SESSION_SECONDES}s`)
    .sign(cle(secret));
}

export async function verifierPreSession(
  jeton: string | undefined,
  secret: string,
): Promise<string | null> {
  if (!jeton) return null;
  try {
    const { payload } = await jwtVerify(jeton, cle(secret));
    return payload.etape === '2fa' ? String(payload.utilisateurId) : null;
  } catch {
    return null;
  }
}
