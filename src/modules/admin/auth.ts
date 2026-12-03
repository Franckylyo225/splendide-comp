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
 *
 *  Un seul rôle, **Administrateur**. Les trois rôles d'avant — super-admin,
 *  éditeur, modérateur — supposaient une équipe assez grande pour que la
 *  séparation des pouvoirs ait un sens ; elle ne l'avait pas, et elle coûtait
 *  un écran de gestion des droits à comprendre. Couper l'accès d'un compte
 *  remplace la rétrogradation, et c'est immédiat.
 *
 *  Il n'y a donc plus de table de droits : tout compte actif peut tout faire.
 *  Ce qui protège, ce sont les mots à saisir pour les actions irréversibles
 *  (`PUBLIER`, `SUPPRIMER`), le journal d'audit, et le second facteur. */

export { COOKIE_ADMIN, DUREE_SESSION_SECONDES };
export type { SessionAdmin };

export type Role = 'admin';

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

/** Un compte sans second facteur : signalé dans le back-office, bloquant avant
 *  la mise en ligne. Tous les comptes sont concernés — ils peuvent tous ouvrir,
 *  fermer et invalider des votes. */
export function deuxFacteursManquant(utilisateur: { deuxFacteursActif: boolean }): boolean {
  return !utilisateur.deuxFacteursActif;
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

/** La session du back-office, **relue en base** à chaque appel.
 *
 *  Le cookie est signé, donc fiable, mais il est figé : il porte le rôle et le
 *  nom tels qu'ils étaient à la connexion, et le middleware le reconduit à
 *  chaque page. Sans cette relecture, couper l'accès d'un compte ou changer
 *  son rôle ne prendrait effet qu'à l'expiration de sa session — jusqu'à huit
 *  heures plus tard. Pour une poignée de comptes, une requête par page est un
 *  prix dérisoire payé pour que « couper l'accès » coupe vraiment l'accès. */
export type SessionAdminActive = SessionAdmin & { photoUrl: string | null };

export async function sessionAdmin(): Promise<SessionAdminActive | null> {
  const session = await verifierSessionAdmin(
    (await cookies()).get(COOKIE_ADMIN)?.value,
    env.SESSION_SECRET,
  );
  if (!session) return null;

  const [compte] = await db
    .select({
      nom: utilisateurs.nom,
      role: utilisateurs.role,
      photoUrl: utilisateurs.photoUrl,
      desactiveLe: utilisateurs.desactiveLe,
    })
    .from(utilisateurs)
    .where(eq(utilisateurs.id, session.utilisateurId))
    .limit(1);

  if (!compte || compte.desactiveLe) return null;
  return { ...session, nom: compte.nom, role: compte.role, photoUrl: compte.photoUrl };
}

export async function fermerSessionAdmin() {
  (await cookies()).delete({ name: COOKIE_ADMIN, path: '/admin' });
}
