import { expect, test, type Page } from '@playwright/test';
import { changerPhase, fermerBase } from './aide-vote';

/** L'accueil change de visage selon la phase de l'édition, et ce changement se
 *  fait en base, sans déploiement (brief §4). Ces parcours écrivent dans la
 *  base : ils sont joués une seule fois, sur mobile. */

test.describe.configure({ mode: 'serial' });

/** Les lectures sont mises en cache (CACHE_TTL=1 s en recette) et servies
 *  pendant leur régénération : une première requête déclenche le rafraîchissement,
 *  la suivante sert le contenu à jour. */
async function appliquerPhase(page: Page, phase: string) {
  await changerPhase(2026, phase);
  // Trois temps : laisser l'entrée de cache expirer, déclencher sa
  // régénération par une requête jetable, puis laisser celle-ci aboutir.
  await page.waitForTimeout(1200);
  await page.request.get('/');
  await page.waitForTimeout(600);
}

test.afterAll(async () => {
  await changerPhase(2026, 'votes_ouverts');
  await fermerBase();
});

test('inscriptions ouvertes : le bandeau appelle à s’inscrire, sans compte à rebours', async ({
  page,
}) => {
  await appliquerPhase(page, 'inscriptions_ouvertes');
  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1 })).toContainText('Tu sais vendre ?');
  await expect(page.getByRole('link', { name: /m’inscrire sur whatsapp/i }).first()).toBeVisible();
  await expect(page.getByRole('timer')).toHaveCount(0);
  // Le bouton Voter de l'en-tête n'apparaît qu'en phase votes ouverts.
  await expect(page.getByRole('link', { name: /^voter$/i })).toHaveCount(0);
});

test('compétition en cours : le bandeau suit le terrain', async ({ page }) => {
  await appliquerPhase(page, 'competition_en_cours');
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Elles vendent');
  await expect(page.getByRole('heading', { name: 'Choisis ta Splendide' })).toBeVisible();
});

test('votes clos : plus de compte à rebours, plus de bouton Voter', async ({ page }) => {
  await appliquerPhase(page, 'votes_clos');
  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1 })).toContainText('Merci pour');
  await expect(page.getByRole('timer')).toHaveCount(0);

  // Les cartes passent en « Voir la fiche ».
  await page.goto('/edition/2026/finalistes');
  await expect(page.getByRole('link', { name: /voir la fiche/i }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: /^voter$/i })).toHaveCount(0);
});

test('résultats : les lauréates de l’édition précédente passent devant', async ({ page }) => {
  await appliquerPhase(page, 'resultats');
  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'Les lauréates' })).toBeVisible();
  await expect(page.getByText('Christianne Adjei').first()).toBeVisible();
});

test('hors saison : un bandeau neutre, jamais une page vide', async ({ page }) => {
  await appliquerPhase(page, 'hors_saison');
  await page.goto('/');

  // Aucun texte de phase n'est saisi pour « hors saison » : le repli prend la main.
  await expect(page.getByRole('heading', { level: 1 })).toContainText('La compétition');
  await expect(page.getByRole('heading', { name: /ça a payé/i })).toBeVisible();
});

test('la fiche candidate suit la phase elle aussi', async ({ page }) => {
  await appliquerPhase(page, 'votes_clos');
  await page.goto('/vote/candidate-01');
  await expect(page.getByRole('button', { name: /votes clos|résultats le/i })).toBeDisabled();

  await appliquerPhase(page, 'votes_ouverts');
  await page.goto('/vote/candidate-01');
  await expect(page.getByRole('button', { name: /^voter pour/i }).first()).toBeEnabled();
});
