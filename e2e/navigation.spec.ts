import { expect, test } from '@playwright/test';

test.describe('en-tête', () => {
  test('affiche le bouton Voter quand les votes sont ouverts', async ({ page }) => {
    await page.goto('/');
    // Le jeu de données place l'édition 2026 en phase votes_ouverts.
    await expect(page.getByRole('link', { name: /voter/i }).first()).toBeVisible();
  });

  test('nomme l’édition courante dans la navigation', async ({ page, isMobile }) => {
    await page.goto('/');
    if (isMobile) await page.getByRole('group').getByLabel('Ouvrir le menu').click();
    await expect(page.getByRole('link', { name: 'L’édition 2026' })).toBeVisible();
  });
});

test.describe('menu mobile', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('s’ouvre sans JavaScript', async ({ browser }) => {
    // Un contexte sans script : le menu doit rester utilisable.
    const contexte = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width: 390, height: 844 },
    });
    const page = await contexte.newPage();
    await page.goto('/');

    const menu = page.getByRole('navigation', { name: 'Menu' });
    await expect(menu).toBeHidden();
    await page.getByLabel('Ouvrir le menu').click();
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('link', { name: 'Candidater' })).toBeVisible();

    await contexte.close();
  });
});

test.describe('pied de page', () => {
  test('porte les coordonnées, les pages légales et l’accès jury', async ({ page }) => {
    await page.goto('/');
    const pied = page.getByRole('contentinfo');

    await expect(pied.getByText('+225 05 03 61 37 67')).toBeVisible();
    await expect(pied.getByText('+225 01 71 79 14 75')).toBeVisible();
    await expect(pied.getByText('Ananeraie Antenne')).toBeVisible();
    await expect(pied.getByText('Hévéa 3, carrefour Onybabré')).toBeVisible();

    for (const libelle of [
      'Règlement des votes',
      'Conditions de participation',
      'Politique de confidentialité',
      'Mentions légales',
      'J’ai un problème pour voter',
    ]) {
      await expect(pied.getByRole('link', { name: libelle })).toBeVisible();
    }

    await expect(pied.getByRole('link', { name: 'Espace jury' })).toBeVisible();
  });

  test('n’affiche que les partenaires institutionnels enregistrés', async ({ page }) => {
    await page.goto('/');
    const pied = page.getByRole('contentinfo');
    // Le jeu de données ne rattache qu'un partenaire institutionnel à 2026 :
    // le bloc ne doit pas inventer de logo de remplacement.
    await expect(pied.getByText('Agence Emploi Jeunes')).toBeVisible();
    await expect(pied.getByText('[Logo institution]')).toHaveCount(0);
  });
});
