import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { base } from './aide-vote';

/** Outils des parcours du jury. L'adaptateur de courriel écrit les messages
 *  dans `.dev/mail/` : c'est là qu'on récupère le lien d'invitation. */

const DOSSIER_MAIL = join(process.cwd(), '.dev', 'mail');

export function dernierLien(): string {
  const fichiers = readdirSync(DOSSIER_MAIL)
    .filter((f) => f.endsWith('.html'))
    .map((f) => ({ f, t: statSync(join(DOSSIER_MAIL, f)).mtimeMs }))
    .sort((a, b) => b.t - a.t);
  if (fichiers.length === 0) throw new Error('Aucun courriel dans .dev/mail');

  const contenu = readFileSync(join(DOSSIER_MAIL, fichiers[0].f), 'utf8');
  const trouve = contenu.match(/href="([^"]*\/jury\/acces\?jeton=[^"]+)"/);
  if (!trouve) throw new Error('Aucun lien de connexion dans le dernier courriel');
  return trouve[1];
}

/** Demande un lien et ouvre la session, comme le ferait un juré. */
export async function connecterJure(page: Page, email: string) {
  await page.goto('/jury');
  await page.getByLabel('Adresse e-mail').fill(email);
  await page.getByRole('button', { name: /recevoir mon lien/i }).click();
  await page.waitForTimeout(400);

  const lien = new URL(dernierLien());
  await page.goto(`/jury/acces${lien.search}`);
  return lien.search;
}

export async function viderNotes(email: string) {
  const sql = base();
  await sql`delete from notes where jure_id in (select id from jures where email = ${email})`;
  await sql`delete from notations where jure_id in (select id from jures where email = ${email})`;
}

/** Affecte un juré à certaines catégories, par code. */
export async function affecterCategories(email: string, codes: string[]) {
  const sql = base();
  const ids = await sql`
    select c.id from categories c
    join editions e on e.id = c.edition_id
    where e.annee = 2026 and c.code = any(${sql.array(codes)})`;
  await sql`
    update jures set categories_affectees = ${sql.array(ids.map((l) => l.id as string), 2950)}
    where email = ${email}`;
}

export async function participationDe(categorie: string, rang = 0) {
  const lignes = await base()`
    select p.id, c.prenom, c.nom from participations p
    join candidates c on c.id = p.candidate_id
    join categories cat on cat.id = p.categorie_id
    join editions e on e.id = p.edition_id
    where e.annee = 2026 and cat.code = ${categorie} and p.statut = 'finaliste'
    order by p.ordre_affichage`;
  return lignes[rang] as unknown as { id: string; prenom: string; nom: string };
}

export async function notesDe(email: string) {
  const lignes = await base()`
    select n.valeur, n.etat from notes n
    join jures j on j.id = n.jure_id
    where j.email = ${email}`;
  return lignes as unknown as { valeur: string; etat: string }[];
}
