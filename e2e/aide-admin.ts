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
 *  catégories, prix et contenus. */
export async function supprimerEdition(annee: number) {
  await base()`delete from editions where annee = ${annee}`;
}

/** Le statut n'est plus stocké : on relit les dates, qui le portent. */
export async function fenetreDe(annee = 2026) {
  const [l] = await base()`
    select est_publiee, ouverture_votes, fermeture_votes, resultats_publies_le
    from editions where annee = ${annee}`;
  return l as unknown as {
    est_publiee: boolean;
    ouverture_votes: Date | null;
    fermeture_votes: Date | null;
    resultats_publies_le: Date | null;
  };
}

/** Vrai quand la fenêtre encadre maintenant et que l'édition est en ligne :
 *  la même règle que `statutEdition()`, relue depuis la base. */
export async function votesOuvertsEnBase(annee = 2026): Promise<boolean> {
  const f = await fenetreDe(annee);
  if (!f.est_publiee || f.resultats_publies_le || !f.ouverture_votes) return false;
  const maintenant = Date.now();
  return (
    new Date(f.ouverture_votes).getTime() <= maintenant &&
    (!f.fermeture_votes || new Date(f.fermeture_votes).getTime() >= maintenant)
  );
}

/** La voix valide la **plus récente**, et non une au hasard : l'écran
 *  d'examen n'affiche que les soixante dernières d'une finaliste. Un vote tiré
 *  au hasard tombait souvent en dehors. */
export async function unVoteValide(annee = 2026) {
  const [l] = await base()`
    select v.id, v.participation_id from votes v
    join editions e on e.id = v.edition_id
    where e.annee = ${annee} and v.etat = 'valide'
    order by v.cree_le desc limit 1`;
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

/** Remet les notes du jury comme le jeu de données les pose : les quatorze
 *  premières finalistes notées, les autres non. */
export async function reinitialiserNotes(annee = 2026) {
  const sql = base();
  await sql`
    update participations set note_jury_sur20 = null
    where edition_id = (select id from editions where annee = ${annee})`;
  await sql`
    update participations p set note_jury_sur20 = 15.00
    where p.edition_id = (select id from editions where annee = ${annee})
      and p.ordre_affichage <= 14`;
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

/** Supprime une finaliste créée par un parcours, par son slug.
 *
 *  Le back-office ne le permet pas — « retirer » dépublie, il n'efface jamais,
 *  parce que les voix reçues doivent rester. Un parcours, lui, ne doit rien
 *  laisser derrière lui : sans cela sa deuxième exécution bute sur un slug
 *  déjà pris, et l'écran répond « existe déjà » au lieu de « ajoutée ». */
export async function supprimerFinalisteDEssai(slug: string) {
  const sql = base();
  await sql`
    delete from votes where participation_id in (
      select p.id from participations p
      join candidates c on c.id = p.candidate_id where c.slug = ${slug})`;
  await sql`
    delete from participations where candidate_id in (
      select id from candidates where slug = ${slug})`;
  await sql`delete from candidates where slug = ${slug}`;
}

/** Annule une proclamation faite par un parcours.
 *
 *  Le back-office ne le permet pas — proclamer est définitif, et c'est voulu —
 *  mais un parcours ne doit pas laisser l'édition 2026 proclamée derrière lui :
 *  tous les autres fichiers la supposent en pleine finale. */
export async function annulerProclamation(annee = 2026) {
  const sql = base();
  await sql`
    delete from resultats
    where edition_id = (select id from editions where annee = ${annee})`;
  await sql`update editions set resultats_publies_le = null where annee = ${annee}`;
}

/** Les prix à « choix manuel » d'une édition, et leur lauréate. */
export async function reglerChoixManuels(annee = 2026, choisir: boolean) {
  const sql = base();
  if (!choisir) {
    await sql`
      update prix set laureate_choisie_id = null
      where edition_id = (select id from editions where annee = ${annee})`;
    return;
  }
  const [premiere] = await sql`
    select p.id from participations p
    join editions e on e.id = p.edition_id
    where e.annee = ${annee} and p.publiee_le is not null
    order by p.ordre_affichage limit 1`;
  await sql`
    update prix set laureate_choisie_id = ${premiere.id}
    where edition_id = (select id from editions where annee = ${annee})
      and mode_attribution = 'decision_organisateur'`;
}

/** Donne une note à toutes les finalistes, ou les efface. */
export async function noterToutLeMonde(annee = 2026, noter: boolean) {
  await base()`
    update participations set note_jury_sur20 = ${noter ? 15.5 : null}
    where edition_id = (select id from editions where annee = ${annee})`;
}

/** Supprime un prix créé par un parcours, par son nom. */
export async function supprimerPrixDEssai(nom: string) {
  await base()`delete from prix where nom = ${nom}`;
}

export async function editionEstPubliee(annee = 2026): Promise<boolean> {
  const [l] = await base()`select est_publiee from editions where annee = ${annee}`;
  return Boolean(l.est_publiee);
}

/** Supprime une édition créée par l'assistant, avec tout ce qu'elle porte. */
export async function supprimerEditionDEssai(annee: number) {
  const sql = base();
  await sql`
    delete from votes where edition_id = (select id from editions where annee = ${annee})`;
  await sql`delete from editions where annee = ${annee}`;
}

/** L'identifiant d'un prix déjà proclamé, pour éprouver le refus de
 *  suppression. Nul si rien n'est proclamé. */
export async function unPrixProclame(annee = 2026): Promise<string | null> {
  const [l] = await base()`
    select distinct r.prix_id from resultats r
    join editions e on e.id = r.edition_id
    where e.annee = ${annee} limit 1`;
  return (l?.prix_id as string | undefined) ?? null;
}
