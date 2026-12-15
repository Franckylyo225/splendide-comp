import { expect, test } from '@playwright/test';
import {
  attendreTexte,
  attendreVote,
  fermerBase,
  fermerVotes,
  ouvrirVotes,
  premiereFinaliste,
  votesAVenir,
} from './aide-vote';

/** L'accueil change de visage selon le **statut déduit** de l'édition.
 *
 *  Il n'y a plus de phase à poser : on déplace les dates de vote, et le site
 *  suit. C'est tout l'intérêt de la refonte — les deux premières bascules se
 *  font seules, le jour venu, sans que personne clique.
 *
 *  Ces parcours écrivent en base : ils sont joués une seule fois, sur mobile. */

test.describe.configure({ mode: 'serial' });

/** Lue en base : le jeu de données pose « Candidate 01 », l'import des vraies
 *  finalistes la remplace. Le parcours ne doit dépendre ni de l'un ni de
 *  l'autre. */
let fiche: { slug: string; nom: string };

test.beforeAll(async () => {
  fiche = await premiereFinaliste();
});

test.afterAll(async () => {
  await ouvrirVotes();
  await attendreTexte('/', 'Quelle vendeuse');
  await fermerBase();
});

test('votes ouverts : le bandeau appelle à voter', async ({ page }) => {
  await ouvrirVotes();
  await attendreTexte('/', 'Quelle vendeuse');
  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1 })).toContainText('Quelle vendeuse');
  await expect(page.getByRole('link', { name: /voter/i }).first()).toBeVisible();
});

test('votes à venir : plus de bouton Voter, mais les finalistes restent visibles', async ({
  page,
}) => {
  await votesAVenir();
  await attendreVote(fiche.slug, false);

  await page.goto(`/vote/${fiche.slug}`);
  await expect(page.getByRole('button', { name: /^voter pour/i })).toHaveCount(0);
  // La fiche existe toujours : on prépare son choix.
  await expect(page.getByRole('heading', { level: 1, name: fiche.nom })).toBeVisible();
});

test('votes fermés : plus de compte à rebours, plus de vote possible', async ({ page }) => {
  await fermerVotes();
  await attendreTexte('/', 'Merci pour');
  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1 })).toContainText('Merci pour');
  await expect(page.getByRole('timer')).toHaveCount(0);

  await page.goto(`/vote/${fiche.slug}`);
  await expect(page.getByRole('button', { name: /votes clos|résultats le/i })).toBeDisabled();
});

test('la bascule se fait seule : aucune écriture entre les deux états', async ({ page }) => {
  // Fenêtre à venir, puis fenêtre ouverte : la seule chose qui change est
  // l'heure qu'il est, pas une colonne de statut.
  await votesAVenir();
  await attendreVote(fiche.slug, false);
  await page.goto(`/vote/${fiche.slug}`);
  await expect(page.getByRole('button', { name: /^voter pour/i })).toHaveCount(0);

  await ouvrirVotes();
  await attendreVote(fiche.slug, true);
  await page.goto(`/vote/${fiche.slug}`);
  await expect(page.getByRole('button', { name: /^voter pour/i }).first()).toBeEnabled();
});
