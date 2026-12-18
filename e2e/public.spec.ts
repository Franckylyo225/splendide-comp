import { expect, test, type Page } from '@playwright/test';
import { base, fermerBase, finalistesEnBase, partsEnBase } from './aide-vote';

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

test.afterAll(fermerBase);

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

  test('le menu principal mène à l’accueil, et tient à 1024 px', async ({ page }) => {
    // 1024 px est le point où le preset du design bascule sur le menu
    // horizontal : c'est la largeur la plus serrée où les cinq entrées
    // doivent tenir côte à côte, pas 1440.
    await page.setViewportSize({ width: 1024, height: 800 });
    await page.goto('/le-concept');

    const menu = page.getByRole('navigation', { name: 'Navigation principale' });
    await expect(menu.getByRole('link', { name: 'Accueil' })).toHaveAttribute('href', '/');

    const deborde = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    );
    expect(deborde, 'le menu déborde à 1024 px').toBe(false);
  });

  test('le menu mobile porte aussi l’accueil', async ({ page }) => {
    // Menu replié, le logo n'est plus à l'écran : sans cette entrée, rien ne
    // ramène à l'accueil depuis le menu.
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto('/le-concept');
    // Le menu mobile est un <details> : son déclencheur est un <summary>,
    // qui n'a pas le rôle « button ». C'est le prix du menu sans JavaScript.
    await page.locator('summary[aria-label="Ouvrir le menu"]').click();
    await expect(
      page.getByRole('navigation', { name: 'Menu' }).getByRole('link', { name: 'Accueil' }),
    ).toBeVisible();
  });
});

test.describe('accueil', () => {
  test('affiche le bandeau de la phase et les chiffres de l’édition précédente', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('1 000 000 FCFA');
    await expect(page.getByText('femmes préinscrites')).toBeVisible();
    await expect(page.getByRole('heading', { name: /ça a payé/i })).toBeVisible();
  });

  test('montre les deux parts réellement enregistrées', async ({ page }) => {
    // Deux composantes, pas trois : le chiffre d'affaires ne pèse plus dans le
    // classement. Le jeu de données pose 0,375 / 0,625, valeurs renormalisées
    // par la migration 0009 depuis l'ancien réglage 0,300 / 0,500 / 0,200.
    await page.goto('/');
    const barre = page.getByRole('img', { name: /classement/i });
    // Les parts **réellement enregistrées**, lues en base : un autre parcours
    // peut les avoir changées, et les coder en dur ferait échouer ce test pour
    // une raison qui n'a rien à voir avec ce qu'il vérifie.
    const attendu = await partsEnBase();
    const etiquette = (await barre.getAttribute('aria-label')) ?? '';
    const [jury, publik] = [...etiquette.matchAll(/(\d+) %/g)].map((m) => Number(m[1]));
    // Exactement 100 % à elles deux : on arrondit une part et on déduit
    // l'autre, sinon 0,625 et 0,375 donneraient 63 % + 38 % = 101 %.
    expect(jury + publik, etiquette).toBe(100);
    expect(jury).toBe(attendu.jury);
    expect(publik).toBe(attendu.public);
  });

  test('le programme de l’édition est du texte libre, repris de la base', async ({ page }) => {
    // Les étapes ne sont plus un écran par étape : elles vivent dans la
    // description de l'édition, saisie en back-office.
    await page.goto('/edition/2026');
    const programme = page.locator('#programme');
    await expect(programme).toContainText('Finale digitale');
    await expect(programme).toContainText('Cérémonie de récompense');
  });
});

test.describe('liste des finalistes', () => {
  test('toutes les finalistes ensemble, sans onglet de catégorie', async ({ page }) => {
    await page.goto('/edition/2026/finalistes');

    // Une seule liste : séparer par catégorie cachait la moitié des
    // finalistes à qui arrivait sur la page.
    await expect(page.getByRole('navigation', { name: 'Catégorie' })).toHaveCount(0);
    await expect(page.locator('a[href*="categorie="]')).toHaveCount(0);

    const fiches = await page.locator('a[href^="/vote/"]').evaluateAll((liens) =>
      [...new Set(liens.map((a) => a.getAttribute('href')))].length,
    );
    const [{ n }] = await finalistesEnBase();
    expect(fiches, 'toutes les finalistes sont sur une seule page').toBe(n);
  });

  test('la catégorie se lit sur chaque carte', async ({ page }) => {
    await page.goto('/edition/2026/finalistes');

    // Puisqu'il n'y a plus d'onglet, c'est la carte qui porte l'information.
    // Chaque fiche en a une, et les deux catégories de l'édition sont
    // représentées.
    const cartes = page.getByRole('article');
    const total = await cartes.count();
    expect(total).toBeGreaterThan(1);

    const categories = new Set<string>();
    for (let i = 0; i < total; i++) {
      const texte = await cartes.nth(i).textContent();
      const trouvee = ['Autodidacte', 'Diplômée'].find((c) => texte?.includes(c));
      expect(trouvee, `la carte ${i + 1} porte sa catégorie`).toBeTruthy();
      if (trouvee) categories.add(trouvee);
    }
    expect(categories.size, 'les deux catégories sont visibles ensemble').toBe(2);
  });
});

test.describe('pages légales', () => {
  test('le règlement reprend les règles enregistrées, pas un texte figé', async ({ page }) => {
    await page.goto('/reglement-des-votes');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Règlement des votes');
    // La règle publiée doit être celle qu'applique le site : une voix par
    // appareil, et les parts réellement enregistrées.
    await expect(page.getByText(/Une voix par appareil et par jour calendaire/)).toBeVisible();
    await expect(page.getByText(/voix par jour et par connexion internet/)).toBeVisible();
    await expect(page.getByText(/% du classement de chaque/)).toBeVisible();
    // Et plus un mot de numéro de téléphone ni de code reçu.
    await expect(page.getByText(/code à six chiffres/i)).toHaveCount(0);
    await expect(page.getByText(/aucune inscription/i).first()).toBeVisible();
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
    { chemin: '/le-concept', titre: 'Tu dis tu sais vendre non ?', fil: 'Le concept' },
    { chemin: '/edition/2026', titre: 'Édition 2026', fil: 'Édition 2026' },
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

  test('le repère de photo ne paraît que là où la photo manque', async ({ page }) => {
    // En développement il aide l'équipe à savoir quelle photo fournir ; le
    // composant le masque dès que NODE_ENV vaut production — et dès que la
    // photo est là.
    //
    // `/contact` attend encore la sienne (l'équipe au bureau de Yopougon),
    // `/le-concept` a la sienne depuis décembre 2026. Si ENTREPRISE GOULI-CO fournit
    // celle de `/contact`, visez une autre page sans photo plutôt que de
    // retirer ce parcours.
    await page.goto('/contact');
    await expect(page.getByText('Photo pleine largeur')).toHaveCount(
      process.env.NODE_ENV === 'production' ? 0 : 1,
    );

    await page.goto('/le-concept');
    await expect(page.getByText('Photo pleine largeur')).toHaveCount(0);
  });
});

test.describe('diaporama du bandeau d’accueil', () => {
  /** Rang de la phrase affichée. Les quatre sont dans le document en
   *  permanence ; c'est l'opacité, animée en CSS, qui désigne la bonne. */
  const rangAffiche = (page: Page) =>
    page
      .locator('li.bandeau-vue')
      .evaluateAll((els) => els.findIndex((e) => Number(getComputedStyle(e).opacity) > 0.9));

  test('quatre photos et quatre phrases se relaient', async ({ page }) => {
    await page.goto('/');

    await expect(page.locator('div.bandeau-vue')).toHaveCount(4);
    await expect(page.locator('li.bandeau-vue')).toHaveCount(4);

    // Au premier rendu, une seule vue est à l'écran. C'est la régression à
    // surveiller : une erreur de phase dans les keyframes les superpose
    // toutes les quatre, et la page reste lisible — elle est seulement
    // illisible en photo.
    expect(await rangAffiche(page)).toBe(0);

    // Puis la deuxième prend la main, sans qu'on ait rien cliqué.
    await expect.poll(() => rangAffiche(page), { timeout: 25_000 }).toBe(1);
  });

  test('en mouvement réduit, le bandeau garde la première vue', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.waitForTimeout(9_000);

    const opacites = await page
      .locator('div.bandeau-vue')
      .evaluateAll((els) => els.map((e) => Number(getComputedStyle(e).opacity)));
    expect(opacites).toEqual([1, 0, 0, 0]);
  });
});

test.describe('devenir partenaire', () => {
  test('la page présente les quatre formules, sans montant', async ({ page }) => {
    await page.goto('/devenir-partenaire');

    // Les quatre formules sont celles de la liste du back-office : ce que la
    // page promet et ce que l'équipe enregistre sont la même chose.
    const formules = page.locator('#formules').getByRole('heading', { level: 3 });
    await expect(formules).toHaveText([
      'Partenaire institutionnel',
      'Sponsor principal',
      'Sponsor d’épreuve',
      'Partenaire média',
    ]);

    // Arbitrage du brief : les contreparties sont publiques, les prix restent
    // dans le dossier. Une page qui affiche un tarif ferme la négociation.
    await expect(page.locator('#formules')).not.toContainText(/FCFA/);

    // Chaque formule mène à un échange, avec son nom déjà dans le message.
    const lien = page
      .locator('#formules')
      .getByRole('link', { name: /demander le dossier/i })
      .first();
    const href = await lien.getAttribute('href');
    expect(decodeURIComponent(href ?? '')).toContain('Partenaire institutionnel');
  });

  test('les chiffres viennent de la base, jamais du code', async ({ page }) => {
    const [attendu] = await base()`
      select blocs -> 'chiffres' -> 0 ->> 'libelle' as libelle
      from contenus where type = 'page' and slug = 'chiffres' limit 1`;
    test.skip(!attendu?.libelle, 'aucun chiffre publié dans ce jeu de données');

    await page.goto('/devenir-partenaire');
    await expect(page.getByText(attendu.libelle as string)).toBeVisible();
  });

  test('l’écran tient dans 360 px', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/devenir-partenaire');
    const { defilement, visible } = await page.evaluate(() => ({
      defilement: document.documentElement.scrollWidth,
      visible: document.documentElement.clientWidth,
    }));
    expect(defilement).toBeLessThanOrEqual(visible);
  });
});

test.describe('contact', () => {
  test('la FAQ de support décrit la règle du vote en vigueur', async ({ page }) => {
    await page.goto('/contact');

    // Elle a promis pendant trois semaines une voix par catégorie et un code
    // reçu sur WhatsApp : deux choses supprimées par la refonte.
    const corps = page.locator('body');
    await expect(corps).not.toContainText(/dans l’autre catégorie/);
    await expect(corps).not.toContainText(/[Cc]ode non reçu/);
    await expect(corps).toContainText(/toutes catégories confondues/);

    // Les quatre portes d'entrée mènent toutes à WhatsApp, avec leur motif.
    const motifs = page.getByRole('link', { name: /je veux participer/i });
    await expect(motifs).toHaveCount(1);
    expect(await motifs.getAttribute('href')).toContain('wa.me');
  });

  test('l’écran tient dans 360 px', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/contact');
    const { defilement, visible } = await page.evaluate(() => ({
      defilement: document.documentElement.scrollWidth,
      visible: document.documentElement.clientWidth,
    }));
    expect(defilement).toBeLessThanOrEqual(visible);
  });
});
