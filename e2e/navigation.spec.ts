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
    // « Édition {année} » n'apparaît que si une édition active est publiée.
    await expect(page.getByRole('link', { name: 'Édition 2026' }).first()).toBeVisible();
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
    // Le menu mène aux pages secondaires et au WhatsApp de l'équipe : les
    // candidates sont ajoutées par l'équipe, il n'y a plus d'inscription
    // publique à proposer ici.
    await expect(menu.getByRole('link', { name: 'Archives' })).toBeVisible();
    await expect(menu.getByRole('link', { name: /\+225/ })).toBeVisible();

    await contexte.close();
  });
});

test.describe('pied de page', () => {
  test('porte les coordonnées et les pages légales', async ({ page }) => {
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

    // La signature de l'agence, tout en bas : elle est sur toutes les pages,
    // donc une adresse fausse le serait partout.
    const signature = pied.getByRole('link', { name: 'Développé par NWC' });
    await expect(signature).toBeVisible();
    expect(await signature.getAttribute('href')).toBe('https://nwc-agency.com');

    // Plus d'espace jury : le lien pointerait sur une 404, dans le pied de
    // page de tout le site.
    await expect(pied.getByRole('link', { name: 'Espace jury' })).toHaveCount(0);
  });

  test('n’affiche que les partenaires institutionnels de l’édition', async ({ page }) => {
    await page.goto('/');
    const pied = page.getByRole('contentinfo');
    const bloc = pied.locator('section').filter({ hasText: 'Partenaires institutionnels' });
    // Les logos sont en chargement différé : il faut les amener à l'écran.
    await bloc.scrollIntoViewIfNeeded();

    // Les logos portent le nom du partenaire en texte alternatif : un logo
    // seul n'est pas lisible par tout le monde.
    await expect(bloc.getByRole('img', { name: 'Commune de Yopougon' })).toBeVisible();
    await expect(
      bloc.getByRole('img', { name: 'Conseil national des jeunes de Côte d’Ivoire' }),
    ).toBeVisible();

    // Et aucun emplacement de remplacement : un partenaire sans logo affiche
    // son nom, jamais un cadre vide.
    await expect(pied.getByText('[Logo institution]')).toHaveCount(0);

    // Les médias et les prestataires ne sont pas « institutionnels ».
    await expect(bloc.getByRole('img', { name: 'Life TV' })).toHaveCount(0);
  });
});

test.describe('menu de téléphone', () => {
  test.use({ viewport: { width: 360, height: 780 } });

  test('se referme quand on change de page', async ({ page }) => {
    await page.goto('/');

    const bouton = page.locator('summary[aria-label="Ouvrir le menu"]');
    const menu = page.getByRole('navigation', { name: 'Menu' });

    await bouton.click();
    await expect(menu).toBeVisible();

    // L'en-tête vit dans la mise en page commune : sans fermeture explicite,
    // Next remplace le contenu **sous** un menu resté ouvert, qui masque
    // alors la page qu'on vient de demander.
    await menu.getByRole('link', { name: 'Le concept' }).click();
    await expect(page).toHaveURL(/\/le-concept$/);
    await expect(menu).toBeHidden();

    // Et la touche Échap, qu'un menu ne devrait jamais ignorer.
    await bouton.click();
    await expect(menu).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
  });
});

test.describe('bande rose défilante', () => {
  test('défile, et s’arrête pour qui demande moins de mouvement', async ({ page }) => {
    await page.goto('/');
    const piste = page.locator('.bandeau-rose-piste');

    const avant = (await piste.boundingBox())!.x;
    await page.waitForTimeout(1500);
    const apres = (await piste.boundingBox())!.x;
    expect(avant - apres).toBeGreaterThan(5);

    // La bande ne doit jamais élargir la page : la piste déborde de sa
    // fenêtre, pas du document.
    const large = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(large).toBeLessThanOrEqual(page.viewportSize()!.width);
  });

  test('à l’arrêt, les mentions restent toutes lisibles, et une seule fois', async ({
    browser,
  }) => {
    const contexte = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await contexte.newPage();
    await page.goto('/');

    const piste = page.locator('.bandeau-rose-piste');
    const avant = (await piste.boundingBox())!.x;
    await page.waitForTimeout(1200);
    expect(Math.abs((await piste.boundingBox())!.x - avant)).toBeLessThan(2);

    // La copie ne sert qu'à la boucle : à l'arrêt elle ne dirait que deux
    // fois la même chose.
    await expect(page.locator('.bandeau-rose-suite:visible')).toHaveCount(1);
    const texte = await page.locator('.bandeau-rose').innerText();
    expect(texte).toContain('COMPÉTITION COMMERCIALE FÉMININE');
    expect(texte).toContain('CE N’EST PAS UN CONCOURS DE BEAUTÉ');

    await contexte.close();
  });
});
