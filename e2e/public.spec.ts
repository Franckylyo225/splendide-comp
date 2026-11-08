import { expect, test, type Page } from '@playwright/test';

/** Le site public : aucune entrée de navigation ne doit mener nulle part, et
 *  rien ne doit déborder à 360 px. */

const PAGES = [
  '/',
  '/le-concept',
  '/edition/2026',
  '/edition/2026/finalistes',
  '/palmares',
  '/palmares/2025',
  '/archives',
  '/candidater',
  '/devenir-partenaire',
  '/actualites',
  '/presse',
  '/contact',
  '/reglement-des-votes',
  '/conditions-participation',
  '/confidentialite',
  '/mentions-legales',
];

async function liensInternes(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll('header a[href], footer a[href]')]
      .map((a) => a.getAttribute('href') ?? '')
      .filter((h) => h.startsWith('/') && !h.startsWith('//')),
  );
}

test.describe('navigation', () => {
  test('toutes les pages du site public répondent', async ({ request }) => {
    for (const chemin of PAGES) {
      const reponse = await request.get(chemin);
      expect(reponse.status(), `${chemin} doit répondre`).toBe(200);
    }
  });

  test('aucun lien de l’en-tête ou du pied de page ne mène à une page absente', async ({
    page,
    request,
  }) => {
    await page.goto('/');
    const liens = [...new Set(await liensInternes(page))];
    expect(liens.length).toBeGreaterThan(8);

    for (const lien of liens) {
      const reponse = await request.get(lien);
      expect(reponse.status(), `lien ${lien}`).toBeLessThan(400);
    }
  });

  test('aucun débordement horizontal à 360 px', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    for (const chemin of ['/', '/le-concept', '/edition/2026', '/palmares', '/contact']) {
      await page.goto(chemin);
      const deborde = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      );
      expect(deborde, `débordement sur ${chemin}`).toBe(false);
    }
  });
});

test.describe('accueil', () => {
  test('affiche le bandeau de la phase et les chiffres de l’édition précédente', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('1 000 000 FCFA');
    await expect(page.getByText('femmes préinscrites')).toBeVisible();
    await expect(page.getByRole('heading', { name: /ça a payé/i })).toBeVisible();
  });

  test('montre la pondération réellement enregistrée', async ({ page }) => {
    await page.goto('/');
    const barre = page.getByRole('img', { name: /classement/i });
    await expect(barre).toHaveAttribute('aria-label', /50 % jury, 30 % public, 20 % ventes/);
  });

  test('la frise désigne la finale digitale comme étape en cours', async ({ page }) => {
    await page.goto('/');
    const frise = page.getByRole('list', { name: 'Étapes de la compétition' });
    const finale = frise.getByRole('listitem').filter({ hasText: 'Finale digitale' });
    await expect(finale).toContainText('En cours');
  });
});

test.describe('pages légales', () => {
  test('le règlement reprend les règles enregistrées, pas un texte figé', async ({ page }) => {
    await page.goto('/reglement-des-votes');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Règlement des votes');
    await expect(page.getByText(/1 vote par numéro, par catégorie/)).toBeVisible();
    await expect(page.getByText(/Côte d’Ivoire/).first()).toBeVisible();
    await expect(page.getByText(/30 % du classement/)).toBeVisible();
  });

  test('chaque page légale porte un sommaire ancré', async ({ page }) => {
    for (const chemin of [
      '/reglement-des-votes',
      '/conditions-participation',
      '/confidentialite',
      '/mentions-legales',
    ]) {
      await page.goto(chemin);
      await expect(page.getByRole('navigation', { name: 'Sommaire' })).toBeVisible();
    }
  });
});

test.describe('palmarès', () => {
  test('affiche les lauréates 2025 sans publier ce qui n’est pas consenti', async ({ page }) => {
    await page.goto('/palmares/2025');
    await expect(page.getByText('Christianne Adjei').first()).toBeVisible();
    await expect(page.getByText('Sadia Blandine Wongbe').first()).toBeVisible();

    // Les consentements « niveau d'études » et « chiffre d'affaires » de 2025
    // ne sont pas accordés : ces champs ne doivent pas apparaître.
    await expect(page.getByText(/Chiffre d’affaires évalué/)).toHaveCount(0);
    await expect(page.getByText('Licence en droit')).toHaveCount(0);
  });
});

test.describe('bandeau des pages secondaires', () => {
  const AVEC_BANDEAU = [
    { chemin: '/le-concept', titre: 'Une compétition commerciale.', fil: 'Le concept' },
    { chemin: '/edition/2026', titre: 'Région à l’honneur', fil: 'Édition 2026' },
    { chemin: '/palmares', titre: 'Elles ont gagné', fil: 'Palmarès' },
    { chemin: '/archives', titre: 'Toutes les éditions', fil: 'Archives' },
    { chemin: '/contact', titre: 'Écris-nous.', fil: 'Contact' },
    { chemin: '/candidater', titre: 'Tu sais vendre ?', fil: 'Candidater' },
    { chemin: '/devenir-partenaire', titre: 'Associez votre marque', fil: 'Devenir partenaire' },
    { chemin: '/actualites', titre: 'On en parle', fil: 'Médias & actualités' },
  ];

  for (const { chemin, titre, fil } of AVEC_BANDEAU) {
    test(`${chemin} porte un bandeau avec fil d’Ariane et titre`, async ({ page }) => {
      await page.goto(chemin);

      // Un seul titre de niveau 1 par page, celui du bandeau.
      const h1 = page.getByRole('heading', { level: 1 });
      await expect(h1).toHaveCount(1);
      await expect(h1).toContainText(titre);

      const ariane = page.getByRole('navigation', { name: 'Fil d’Ariane' }).first();
      await expect(ariane.getByRole('link', { name: 'Accueil' })).toBeVisible();
      await expect(ariane).toContainText(fil);
    });
  }

  test('le repère de photo ne part jamais en production', async ({ page }) => {
    // En développement il aide l'équipe à savoir quelle photo fournir ; le
    // composant le masque dès que NODE_ENV vaut production.
    await page.goto('/le-concept');
    const repere = page.getByText('Photo pleine largeur');
    await expect(repere).toHaveCount(process.env.NODE_ENV === 'production' ? 0 : 1);
  });
});
