import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { env } from '@/lib/env';
import {
  COOKIE_JURY,
  INACTIVITE_SECONDES,
  optionsCookieJury,
  signerSession,
  verifierSession,
  type SessionJure,
} from './jeton-session';

/** Accès du jury : pas de mot de passe, un lien d'invitation à usage unique
 *  puis une session courte. Plus simple pour des jurés qui se connectent trois
 *  fois dans l'année, et toute une classe de problèmes disparaît — mots de
 *  passe oubliés, réutilisés, partagés (brief §7.1).
 *
 *  Le renouvellement de la session au fil des pages est fait par le middleware :
 *  un cookie ne peut pas être posé pendant le rendu d'une page. */

export { COOKIE_JURY, INACTIVITE_SECONDES };
export type { SessionJure };

/** Le lien d'invitation ne vit que 30 minutes. */
export const VALIDITE_LIEN_MINUTES = 30;

export function genererJeton(): string {
  return randomBytes(32).toString('base64url');
}

export function hacherJeton(jeton: string): string {
  return createHmac('sha256', env.SESSION_SECRET).update(jeton).digest('hex');
}

export function jetonCorrespond(jeton: string, hashAttendu: string | null): boolean {
  if (!hashAttendu) return false;
  const a = Buffer.from(hacherJeton(jeton), 'utf8');
  const b = Buffer.from(hashAttendu, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function ouvrirSession(jureId: string, editionId: string) {
  const jeton = await signerSession({ jureId, editionId }, env.SESSION_SECRET);
  (await cookies()).set(COOKIE_JURY, jeton, optionsCookieJury(env.NODE_ENV === 'production'));
}

export async function sessionJure(): Promise<SessionJure | null> {
  return verifierSession((await cookies()).get(COOKIE_JURY)?.value, env.SESSION_SECRET);
}

export async function fermerSession() {
  (await cookies()).delete({ name: COOKIE_JURY, path: '/jury' });
}
