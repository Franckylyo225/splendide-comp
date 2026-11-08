import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { env } from '@/lib/env';

/** Deux cookies, deux durées de vie.
 *
 *  `sp_votant` : le numéro a été vérifié, il ne le sera plus pendant 30 jours.
 *  C'est le levier d'économie principal du projet — sans lui, chaque jour de
 *  vote recoûterait un code à chaque votante (brief §12.6).
 *
 *  `sp_intention` : le temps d'un parcours, entre la demande de code et sa
 *  validation. Il porte l'identifiant de la demande, pas le numéro. */

const CLE = new TextEncoder().encode(env.SESSION_SECRET);

export const COOKIE_VOTANT = 'sp_votant';
export const COOKIE_INTENTION = 'sp_intention';

export type SessionVotant = { votantId: string };

export type Intention = {
  demandeId: string;
  slug: string;
  participationId: string;
  categorieId: string;
  canal: 'whatsapp' | 'sms';
  numeroMasque: string;
};

async function signer(charge: Record<string, unknown>, duree: string): Promise<string> {
  return new SignJWT(charge)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(duree)
    .sign(CLE);
}

async function lire<T>(jeton: string | undefined): Promise<T | null> {
  if (!jeton) return null;
  try {
    const { payload } = await jwtVerify(jeton, CLE);
    return payload as T;
  } catch {
    // Jeton expiré ou falsifié : on repart d'un parcours vierge.
    return null;
  }
}

export async function poserSessionVotant(votantId: string, dureeJours: number) {
  const jeton = await signer({ votantId }, `${dureeJours}d`);
  (await cookies()).set(COOKIE_VOTANT, jeton, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: dureeJours * 24 * 3600,
  });
}

export async function sessionVotant(): Promise<SessionVotant | null> {
  return lire<SessionVotant>((await cookies()).get(COOKIE_VOTANT)?.value);
}

export async function poserIntention(intention: Intention) {
  const jeton = await signer({ ...intention }, '15m');
  (await cookies()).set(COOKIE_INTENTION, jeton, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 15 * 60,
  });
}

export async function intentionCourante(): Promise<Intention | null> {
  return lire<Intention>((await cookies()).get(COOKIE_INTENTION)?.value);
}

export async function effacerIntention() {
  (await cookies()).delete(COOKIE_INTENTION);
}
