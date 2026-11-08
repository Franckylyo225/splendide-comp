import { hash, verify } from '@node-rs/argon2';
import { eq } from 'drizzle-orm';
import { cookies } from 'next/headers';
import * as OTPAuth from 'otpauth';
import { db } from '@/db/client';
import { utilisateurs } from '@/db/schema';
import { env } from '@/lib/env';
import {
  COOKIE_ADMIN,
  DUREE_SESSION_SECONDES,
  optionsCookieAdmin,
  signerSessionAdmin,
  verifierSessionAdmin,
  type SessionAdmin,
} from './jeton-session';

/** Authentification du back-office : mot de passe puis second facteur.
 *  Deux facteurs obligatoires pour le super-admin et le modérateur (brief §8.1)
 *  — ce sont les deux rôles qui peuvent ouvrir, fermer et invalider des votes. */

export { COOKIE_ADMIN, DUREE_SESSION_SECONDES };
export type { SessionAdmin };

export type Role = 'super_admin' | 'editeur' | 'moderateur';

/** Rôles pour lesquels le second facteur doit être actif en production :
 *  ce sont ceux qui peuvent ouvrir, fermer et invalider des votes. */
export const ROLES_AVEC_DEUX_FACTEURS: Role[] = ['super_admin', 'moderateur'];

/** Le second facteur est demandé compte par compte, par le réglage
 *  `deux_facteurs_actif`. Il est désactivé pendant la recette pour ne pas
 *  gêner les essais, et doit être rallumé avant la mise en ligne — l'écran
 *  d'accueil du back-office le rappelle tant que ce n'est pas fait. */
export function exigeDeuxFacteurs(utilisateur: {
  role: string;
  deuxFacteursActif: boolean;
  deuxFacteursSecret: string | null;
}): boolean {
  return utilisateur.deuxFacteursActif && Boolean(utilisateur.deuxFacteursSecret);
}

/** Comptes sensibles qui n'ont pas encore de second facteur : signalés dans
 *  le back-office, bloquants avant la mise en ligne. */
export function deuxFacteursManquant(utilisateur: {
  role: string;
  deuxFacteursActif: boolean;
}): boolean {
  return ROLES_AVEC_DEUX_FACTEURS.includes(utilisateur.role as Role) && !utilisateur.deuxFacteursActif;
}

export async function hacherMotDePasse(motDePasse: string): Promise<string> {
  return hash(motDePasse);
}

export async function motDePasseCorrect(motDePasse: string, empreinte: string): Promise<boolean> {
  try {
    return await verify(empreinte, motDePasse);
  } catch {
    return false;
  }
}

export function genererSecretTotp(): string {
  return new OTPAuth.Secret({ size: 20 }).base32;
}

export function urlTotp(secret: string, email: string): string {
  return new OTPAuth.TOTP({
    issuer: 'Splendide Compétition',
    label: email,
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secret),
  }).toString();
}

/** Tolérance d'une fenêtre avant et après : les horloges dérivent. */
export function codeTotpCorrect(secret: string, code: string): boolean {
  const totp = new OTPAuth.TOTP({
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secret),
  });
  return totp.validate({ token: code.replace(/\s/g, ''), window: 1 }) !== null;
}

export async function utilisateurParEmail(email: string) {
  const [u] = await db
    .select()
    .from(utilisateurs)
    .where(eq(utilisateurs.email, email.trim().toLowerCase()))
    .limit(1);
  return u && !u.desactiveLe ? u : null;
}

export async function ouvrirSessionAdmin(session: SessionAdmin) {
  const jeton = await signerSessionAdmin(session, env.SESSION_SECRET);
  (await cookies()).set(COOKIE_ADMIN, jeton, optionsCookieAdmin(env.NODE_ENV === 'production'));
}

export async function sessionAdmin(): Promise<SessionAdmin | null> {
  return verifierSessionAdmin((await cookies()).get(COOKIE_ADMIN)?.value, env.SESSION_SECRET);
}

export async function fermerSessionAdmin() {
  (await cookies()).delete({ name: COOKIE_ADMIN, path: '/admin' });
}

/** Droits par écran (brief §8.1). Le rôle décide, pas l'affichage. */
export const DROITS = {
  configurerEdition: ['super_admin'],
  changerPhase: ['super_admin'],
  gererCandidates: ['super_admin', 'editeur'],
  saisirChiffreAffaires: ['super_admin'],
  voirVotes: ['super_admin', 'editeur', 'moderateur'],
  invaliderVotes: ['super_admin', 'moderateur'],
  gererJury: ['super_admin'],
  publierResultats: ['super_admin'],
  gererContenus: ['super_admin', 'editeur'],
  voirJournal: ['super_admin', 'moderateur'],
} as const;

export function aLeDroit(role: string, droit: keyof typeof DROITS): boolean {
  return (DROITS[droit] as readonly string[]).includes(role);
}
