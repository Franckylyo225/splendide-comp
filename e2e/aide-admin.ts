import type { Page } from '@playwright/test';
import * as OTPAuth from 'otpauth';
import { base } from './aide-vote';

/** Outils des parcours du back-office. Les identifiants viennent du jeu de
 *  données local : ils ne fonctionnent que sur une base de développement. */

export const COMPTES = {
  superAdmin: 'admin@goulico.ci',
  editeur: 'contenus@goulico.ci',
  moderateur: 'votes@goulico.ci',
};

export const MOT_DE_PASSE = 'splendide-dev-2026';
const SECRET_TOTP = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';

export function codeTotp(): string {
  return new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(SECRET_TOTP) }).generate();
}

export async function connecterAdmin(page: Page, email = COMPTES.superAdmin) {
  await page.goto('/admin/connexion');
  await page.getByLabel('Adresse e-mail').fill(email);
  await page.getByLabel('Mot de passe').fill(MOT_DE_PASSE);
  await page.getByRole('button', { name: 'Se connecter' }).click();

  // Les rôles qui touchent aux votes passent par un second facteur.
  const champCode = page.getByLabel(/code à six chiffres/i);
  if (await champCode.isVisible().catch(() => false)) {
    await champCode.fill(codeTotp());
    await page.getByRole('button', { name: 'Valider' }).click();
  }
  await page.waitForURL(/\/admin(\?|$)/, { timeout: 15_000 });
}

/** Supprime une édition créée par un parcours. La cascade emporte ses
 *  catégories, étapes, prix, critères, règles et contenus. */
export async function supprimerEdition(annee: number) {
  await base()`delete from editions where annee = ${annee}`;
}

export async function phaseDe(annee = 2026) {
  const [l] = await base()`select phase_courante from editions where annee = ${annee}`;
  return String(l.phase_courante);
}

export async function unVoteValide(annee = 2026) {
  const [l] = await base()`
    select v.id, v.participation_id from votes v
    join editions e on e.id = v.edition_id
    where e.annee = ${annee} and v.etat = 'valide' limit 1`;
  return l as unknown as { id: string; participation_id: string };
}

export async function etatDuVote(id: string) {
  const [l] = await base()`select etat, motif_invalidation from votes where id = ${id}`;
  return l as unknown as { etat: string; motif_invalidation: string | null };
}

export async function revaliderVote(id: string) {
  await base()`
    update votes set etat = 'valide', invalide_le = null, invalide_par = null,
                     motif_invalidation = null where id = ${id}`;
}

/** Remet la notation en état pour les tests suivants.
 *  Une note verrouillée ne peut pas être déverrouillée — le déclencheur
 *  `notes_definitives` l'interdit, et c'est exactement ce qu'on veut en
 *  production. Le nettoyage passe donc par une suppression puis une
 *  réinsertion, ce qu'aucun écran ne permet. */
export async function rouvrirNotation(annee = 2026) {
  const sql = base();
  await sql`
    update jures set notation_cloturee_le = null
    where edition_id = (select id from editions where annee = ${annee})`;

  const verrouillees = await sql`
    select jure_id, participation_id, critere_id, valeur, commentaire, validee_le
    from notes where etat = 'verrouillee'`;
  if (verrouillees.length === 0) return;

  await sql`delete from notes where etat = 'verrouillee'`;
  for (const n of verrouillees) {
    await sql`
      insert into notes (jure_id, participation_id, critere_id, valeur, commentaire, etat, validee_le)
      values (${n.jure_id}, ${n.participation_id}, ${n.critere_id}, ${n.valeur},
              ${n.commentaire}, 'validee', ${n.validee_le})`;
  }
}

/** Le second facteur est un réglage par compte : les parcours qui le testent
 *  l'allument eux-mêmes, et le remettent comme ils l'ont trouvé. */
export async function lireDeuxFacteurs(email: string): Promise<boolean> {
  const [l] = await base()`select deux_facteurs_actif from utilisateurs where email = ${email}`;
  return Boolean(l.deux_facteurs_actif);
}

export async function reglerDeuxFacteurs(email: string, valeur: boolean) {
  await base()`update utilisateurs set deux_facteurs_actif = ${valeur} where email = ${email}`;
}

/** Supprime un compte créé par un parcours. Le back-office ne le permet pas —
 *  et c'est voulu, le journal d'audit renvoie à des identifiants qui doivent
 *  continuer d'exister — mais un jeu de test ne doit rien laisser derrière lui. */
export async function supprimerCompte(email: string) {
  await base()`delete from utilisateurs where email = ${email}`;
}

/** Le secret du second facteur, pour calculer un vrai code dans un parcours. */
export async function secretDeuxFacteurs(email: string): Promise<string | null> {
  const [l] = await base()`select deux_facteurs_secret from utilisateurs where email = ${email}`;
  return (l?.deux_facteurs_secret as string | null) ?? null;
}

export function codePour(secret: string): string {
  return new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(secret) }).generate();
}
