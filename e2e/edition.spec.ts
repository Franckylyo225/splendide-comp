import { expect, test } from '@playwright/test';
import { connecterAdmin, supprimerEdition } from './aide-admin';
import { fermerBase } from './aide-vote';

/** Création d'une édition par l'équipe.
 *
 *  C'est le geste qui fait sortir le site de sa version sans compétition : tant
 *  que personne n'a créé puis mis en ligne une édition, le site ne parle que
 *  des archives. Le parcours écrit en base : il est joué une seule fois, et
 *  l'édition d'essai est supprimée à la fin.
 */

const ANNEE = 2031;
/** Année distincte pour les parcours qui doivent échouer avant toute écriture. */
const ANNEE_LIBRE = 2032;

test.describe.configure({ mode: 'serial' });

test.afterAll(async () => {
  await supprimerEdition(ANNEE);
  await supprimerEdition(ANNEE_LIBRE);
  await fermerBase();
});

test('créer une édition, la régler, la mettre en ligne puis la retirer', async ({ page }) => {
  await supprimerEdition(ANNEE);
  await connecterAdmin(page);

  await page.goto('/admin/competition/editions');
  await page.getByRole('link', { name: 'Nouvelle édition' }).click();

  await page.getByRole('spinbutton', { name: 'Année' }).fill(String(ANNEE));
  await page.getByRole('textbox', { name: 'Libellé affiché' }).fill(`Édition ${ANNEE}`);
  await page.getByRole('textbox', { name: 'Région à l’honneur' }).fill('Région d’essai');
  await page.getByRole('button', { name: /créer l’édition/i }).click();

  // Elle naît brouillon : invisible du public.
  await expect(page.getByText(/édition créée, en brouillon/i)).toBeVisible();
  const ligne = page.getByRole('row', { name: new RegExp(String(ANNEE)) });
  await expect(ligne.getByText('Brouillon')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: new RegExp(`Édition ${ANNEE}`) }),
  ).toBeVisible();

  // Les sept étapes du format ont été reprises, demi-finale comprise.
  await expect(page.getByRole('checkbox', { name: /finale digitale/i })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: /demi-finale/i })).not.toBeChecked();

  // Le site public ne la connaît pas encore.
  await expect(await page.request.get(`/edition/${ANNEE}`)).not.toBeOK();

  // Mise en ligne, puis retrait : le retrait exige le mot RETIRER.
  await page.getByRole('button', { name: /mettre en ligne/i }).click();
  await expect(page.getByText(/édition en ligne/i).first()).toBeVisible();
  await expect(ligne.getByText('En ligne')).toBeVisible();
  await expect(await page.request.get(`/edition/${ANNEE}`)).toBeOK();

  await page.getByRole('button', { name: /retirer du site/i }).click();
  await expect(page.getByRole('alert')).toContainText(/RETIRER/);
  await expect(ligne.getByText('En ligne')).toBeVisible();

  await page.getByRole('textbox', { name: /saisissez retirer/i }).fill('RETIRER');
  await page.getByRole('button', { name: /retirer du site/i }).click();
  await expect(page.getByText(/retirée du site public/i)).toBeVisible();
  await expect(ligne.getByText('Brouillon')).toBeVisible();
});

test('refuse une année déjà prise', async ({ page }) => {
  await connecterAdmin(page);
  await page.goto('/admin/competition/editions/nouvelle');

  await page.getByRole('spinbutton', { name: 'Année' }).fill('2026');
  await page.getByRole('button', { name: /créer l’édition/i }).click();

  await expect(page.getByRole('alert')).toContainText(/existe déjà/i);
});

test('refuse une pondération qui ne fait pas 100 %', async ({ page }) => {
  await connecterAdmin(page);
  await page.goto('/admin/competition/editions/nouvelle');

  await page.getByRole('spinbutton', { name: 'Année' }).fill(String(ANNEE_LIBRE));
  await page.getByRole('spinbutton', { name: 'Jury (%)' }).fill('60');
  await page.getByRole('button', { name: /créer l’édition/i }).click();

  await expect(page.getByRole('alert')).toContainText(/110 % : elle doit faire exactement 100 %/);
});
