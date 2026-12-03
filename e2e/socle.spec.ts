import { expect, test } from '@playwright/test';

test.describe('socle', () => {
  test('la page du design system charge les polices et les couleurs du dossier de design', async ({
    page,
  }) => {
    await page.goto('/socle');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    // `getComputedStyle` rend la police de repli tant qu'Anton n'est pas
    // chargée. Sous charge, elle arrive après l'assertion : on attend donc que
    // le navigateur le dise, au lieu de parier.
    await page.evaluate(() => document.fonts.ready);

    const famille = await page
      .getByTestId('titre-display')
      .evaluate((el) => getComputedStyle(el).fontFamily);
    expect(famille).toContain('Anton');

    const fond = await page
      .getByTestId('pastille-rose-500')
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(fond).toBe('rgb(230, 0, 126)');
  });

  test('aucun défilement horizontal à 360 px', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    for (const url of ['/', '/socle']) {
      await page.goto(url);
      const debordement = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(debordement, `défilement horizontal sur ${url}`).toBe(false);
    }
  });
});
