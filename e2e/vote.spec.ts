import { expect, test, type Page } from '@playwright/test';
import {
  changerPhase,
  ipUnique,
  lireExigeOtp,
  rechauffer,
  reglerExigeOtp,
  dernierCode,
  expirerCode,
  fermerBase,
  nombreDeVotes,
  numeroUnique,
  slugsFinalistes,
  supprimerVotant,
} from './aide-vote';

/** Les dix scénarios obligatoires du lot 2 (docs/PLAN_DEV.md).
 *  Ce sont eux qui disent si le parcours de vote est livrable. */

test.describe.configure({ mode: 'serial' });


/* Ces parcours écrivent dans la base et changent la phase de l'édition : les
   jouer en parallèle sur deux navigateurs les ferait s'annuler l'un l'autre.
   Le projet « ordinateur » les ignore (playwright.config.ts) ; ils sont
   recettés sur mobile, le contexte de la grande majorité des votes. */

let auto: string;
let dipl: string;

let exigeOtpInitial = true;

test.beforeAll(async () => {
  // Ces parcours testent la vérification par code : on l'exige, quel que soit
  // le réglage de recette en cours, et on le remet ensuite comme on l'a trouvé.
  exigeOtpInitial = await lireExigeOtp();
  await reglerExigeOtp(true);

  const finalistes = await slugsFinalistes();
  auto = finalistes.find((f) => f.categorie === 'autodidacte')!.slug;
  dipl = finalistes.find((f) => f.categorie === 'diplomee')!.slug;
  await rechauffer(`/vote/${auto}`);
});

test.afterAll(async () => {
  await reglerExigeOtp(exigeOtpInitial);
  await fermerBase();
});

/** Ouvre la fiche avec sa propre adresse IP, puis la modale. */
async function ouvrirModale(page: Page, slug: string, ip = ipUnique()) {
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': ip });
  await page.goto(`/vote/${slug}`);
  await page.getByRole('button', { name: /^voter pour/i }).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  return ip;
}

async function saisirNumero(page: Page, numero: string, attendreEtape2 = true) {
  await page.getByLabel('Numéro de téléphone').fill(numero);
  await page.getByRole('button', { name: 'Recevoir mon code' }).click();
  // On attend l'étape suivante avant de lire le code : sinon on le cherche
  // dans le journal avant que l'adaptateur ne l'ait écrit.
  if (attendreEtape2) {
    await expect(page.getByRole('heading', { name: 'Entre le code reçu' })).toBeVisible();
  }
}

/** Next ajoute un annonceur de route avec role=alert : on cible l'alerte de la
 *  modale, pas celle du cadre. */
function alerte(page: Page) {
  return page.getByRole('dialog').getByRole('alert');
}

async function saisirCode(page: Page, code: string) {
  for (const [i, chiffre] of [...code].entries()) {
    await page.getByLabel(`Chiffre ${i + 1}`).fill(chiffre);
  }
}

test('1 · voter de bout en bout en quatre interactions', async ({ page }) => {
  const numero = numeroUnique();
  try {
    await ouvrirModale(page, auto); // 1. appui sur Voter
    await saisirNumero(page, numero); // 2. saisie + 3. envoi
    await expect(page.getByRole('heading', { name: 'Entre le code reçu' })).toBeVisible();

    await saisirCode(page, dernierCode(numero)); // 4. saisie du code, validation automatique
    await expect(page.getByRole('heading', { name: 'Merci !' })).toBeVisible();
    await expect(page.getByText(/ton vote pour .* est enregistré/i)).toBeVisible();

    expect(await nombreDeVotes(numero)).toBe(1);
  } finally {
    await supprimerVotant(numero);
  }
});

test('2 · un double appui ne crée jamais deux votes', async ({ page }) => {
  const numero = numeroUnique();
  try {
    const ip = await ouvrirModale(page, auto);
    await saisirNumero(page, numero);
    const code = dernierCode(numero);

    // Deux validations simultanées du même code : le jeton n'est consommé qu'une fois.
    const entetes = { 'x-forwarded-for': ip };
    const [a, b] = await Promise.all([
      page.request.post('/api/vote/confirm', { data: { slug: auto, code }, headers: entetes }),
      page.request.post('/api/vote/confirm', { data: { slug: auto, code }, headers: entetes }),
    ]);
    expect([a.status(), b.status()].filter((s) => s === 200)).toHaveLength(1);
    expect(await nombreDeVotes(numero)).toBe(1);
  } finally {
    await supprimerVotant(numero);
  }
});

test('3 · trois codes faux et la demande est épuisée', async ({ page }) => {
  const numero = numeroUnique();
  try {
    await ouvrirModale(page, auto);
    await saisirNumero(page, numero);

    await saisirCode(page, '000000');
    await expect(alerte(page)).toContainText('Ce code n’est pas le bon');
    await expect(alerte(page)).toContainText('2 essais');

    await saisirCode(page, '111111');
    await expect(alerte(page)).toContainText('1 essai');

    await saisirCode(page, '222222');
    await expect(alerte(page)).toContainText('Trop d’essais');

    expect(await nombreDeVotes(numero)).toBe(0);
  } finally {
    await supprimerVotant(numero);
  }
});

test('4 · un code expiré est refusé et annoncé comme tel', async ({ page }) => {
  const numero = numeroUnique();
  try {
    await ouvrirModale(page, auto);
    await saisirNumero(page, numero);
    const code = dernierCode(numero);
    await expirerCode(numero);

    await saisirCode(page, code);
    await expect(alerte(page)).toContainText('Ce code a expiré');
    expect(await nombreDeVotes(numero)).toBe(0);
  } finally {
    await supprimerVotant(numero);
  }
});

test('5 · deuxième vote du jour dans la même catégorie : refusé avant tout envoi', async ({ page }) => {
  const numero = numeroUnique();
  try {
    const ip = await ouvrirModale(page, auto);
    await saisirNumero(page, numero);
    await saisirCode(page, dernierCode(numero));
    await expect(page.getByRole('heading', { name: 'Merci !' })).toBeVisible();

    // Le numéro est désormais vérifié : un nouvel appui tente le vote direct.
    const reponse = await page.request.post('/api/vote/confirm', {
      data: { slug: auto },
      headers: { 'x-forwarded-for': ip },
    });
    expect(reponse.status()).toBe(409);
    expect((await reponse.json()).message).toMatch(/déjà voté/i);
    expect(await nombreDeVotes(numero)).toBe(1);
  } finally {
    await supprimerVotant(numero);
  }
});

test('6 · le même jour, le vote dans l’autre catégorie reste possible', async ({ page }) => {
  const numero = numeroUnique();
  try {
    const ip = await ouvrirModale(page, auto);
    await saisirNumero(page, numero);
    await saisirCode(page, dernierCode(numero));
    await expect(page.getByRole('heading', { name: 'Merci !' })).toBeVisible();
    await expect(page.getByText(/est encore disponible/i)).toBeVisible();

    const reponse = await page.request.post('/api/vote/confirm', {
      data: { slug: dipl },
      headers: { 'x-forwarded-for': ip },
    });
    expect(reponse.status()).toBe(200);
    expect(await nombreDeVotes(numero)).toBe(2);
  } finally {
    await supprimerVotant(numero);
  }
});

test('7 · session vérifiée : un seul appui suffit', async ({ page }) => {
  const numero = numeroUnique();
  try {
    await ouvrirModale(page, auto);
    await saisirNumero(page, numero);
    await saisirCode(page, dernierCode(numero));
    await expect(page.getByRole('heading', { name: 'Merci !' })).toBeVisible();

    // Nouvelle fiche, même navigateur : ni numéro ni code redemandés.
    await page.goto(`/vote/${dipl}`);
    await page.getByRole('button', { name: /^voter pour/i }).first().click();
    await expect(page.getByRole('heading', { name: 'Merci !' })).toBeVisible();
    await expect(page.getByLabel('Numéro de téléphone')).toHaveCount(0);

    expect(await nombreDeVotes(numero)).toBe(2);
  } finally {
    await supprimerVotant(numero);
  }
});

test('8 · un indicatif hors liste est refusé sans qu’aucun code soit envoyé', async ({ page }) => {
  await ouvrirModale(page, auto);
  await page.getByLabel('Numéro de téléphone').fill('+8613800138000');
  await page.getByRole('button', { name: 'Recevoir mon code' }).click();

  await expect(alerte(page)).toContainText('Côte d’Ivoire et de la diaspora');
  await expect(page.getByRole('heading', { name: 'Entre le code reçu' })).toHaveCount(0);
});

test('9 · réseau coupé : le vote n’est pas enregistré et on le dit', async ({ page }) => {
  const numero = numeroUnique();
  try {
    await ouvrirModale(page, auto);
    await page.route('**/api/vote/otp', (route) => route.abort('failed'));
    await saisirNumero(page, numero, false);

    await expect(alerte(page)).toContainText('Connexion perdue');
    expect(await nombreDeVotes(numero)).toBe(0);

    // Reprise : la même modale fonctionne dès que le réseau revient.
    await page.unroute('**/api/vote/otp');
    await page.getByRole('button', { name: 'Recevoir mon code' }).click();
    await expect(page.getByRole('heading', { name: 'Entre le code reçu' })).toBeVisible();
  } finally {
    await supprimerVotant(numero);
  }
});

test('10 · votes fermés pendant le parcours : interruption propre', async ({ page }) => {
  const numero = numeroUnique();
  try {
    await ouvrirModale(page, auto);
    await saisirNumero(page, numero);
    const code = dernierCode(numero);

    await changerPhase(2026, 'votes_clos');
    await saisirCode(page, code);

    await expect(alerte(page)).toContainText('Les votes viennent de fermer');
    expect(await nombreDeVotes(numero)).toBe(0);
  } finally {
    await changerPhase(2026, 'votes_ouverts');
    // Le contexte d'édition est mis en cache et servi pendant sa
    // régénération : sans ce réchauffage, le parcours suivant tirerait ses
    // premières requêtes sur une phase encore « votes clos ».
    await rechauffer(`/vote/${auto}`);
    await supprimerVotant(numero);
  }
});

test('11 · la limitation de débit protège le budget des codes', async ({ page }) => {
  // Adresse fixe réservée aux tests : la limite se compte par /24.
  const ip = '203.0.113.7';
  const numeros: string[] = [];
  try {
    await page.setExtraHTTPHeaders({ 'x-forwarded-for': ip });
    const statuts: number[] = [];
    for (let i = 0; i < 7; i++) {
      const numero = numeroUnique();
      numeros.push(numero);
      const r = await page.request.post('/api/vote/otp', {
        data: { slug: auto, numero },
        headers: { 'x-forwarded-for': ip },
      });
      statuts.push(r.status());
    }
    // Cinq demandes par heure et par connexion : les suivantes sont refusées.
    expect(statuts).toEqual([200, 200, 200, 200, 200, 429, 429]);
  } finally {
    for (const n of numeros) await supprimerVotant(n);
  }
});

test('12 · deux votes simultanés en session : la base n’en garde qu’un', async ({ page }) => {
  const numero = numeroUnique();
  try {
    const ip = await ouvrirModale(page, auto);
    await saisirNumero(page, numero);
    await saisirCode(page, dernierCode(numero));
    await expect(page.getByRole('heading', { name: 'Merci !' })).toBeVisible();

    // Même catégorie, deux requêtes en même temps : c'est l'index unique
    // partiel de la base qui tranche, pas le code applicatif.
    const entetes = { 'x-forwarded-for': ip };
    const reponses = await Promise.all([
      page.request.post('/api/vote/confirm', { data: { slug: dipl }, headers: entetes }),
      page.request.post('/api/vote/confirm', { data: { slug: dipl }, headers: entetes }),
    ]);
    expect(reponses.filter((r) => r.status() === 200)).toHaveLength(1);
    const refusee = reponses.find((r) => r.status() !== 200)!;
    expect((await refusee.json()).message).toMatch(/déjà voté/i);

    expect(await nombreDeVotes(numero)).toBe(2); // un en Autodidacte, un en Diplômée
  } finally {
    await supprimerVotant(numero);
  }
});

test('13 · le vote fonctionne entièrement sans JavaScript', async ({ browser }) => {
  const numero = numeroUnique();
  const contexte = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
    extraHTTPHeaders: { 'x-forwarded-for': ipUnique() },
  });
  const page = await contexte.newPage();

  try {
    // 1. La fiche : le bouton Voter est un vrai formulaire, pas un script.
    await page.goto(`/vote/${auto}`);
    await page.getByRole('button', { name: /^voter pour/i }).first().click();

    // 2. Saisie du numéro sur une page dédiée.
    await expect(page).toHaveURL(new RegExp(`/vote/${auto}/numero`));
    await page.getByLabel('Numéro de téléphone').fill(numero);
    await page.getByRole('button', { name: 'Recevoir mon code' }).click();

    // 3. Saisie du code.
    await expect(page).toHaveURL(new RegExp(`/vote/${auto}/code`));
    await expect(page.getByText(/envoyé sur whatsapp/i)).toBeVisible();
    await page.getByLabel('Code à six chiffres').fill(dernierCode(numero));
    await page.getByRole('button', { name: 'Valider mon vote' }).click();

    // 4. Confirmation.
    await expect(page).toHaveURL(new RegExp(`/vote/${auto}/merci`));
    await expect(page.getByRole('heading', { name: 'Merci !' })).toBeVisible();
    expect(await nombreDeVotes(numero)).toBe(1);

    // La session suit : un second vote, dans l'autre catégorie, en un seul envoi.
    await page.goto(`/vote/${dipl}`);
    await page.getByRole('button', { name: /^voter pour/i }).first().click();
    await expect(page).toHaveURL(new RegExp(`/vote/${dipl}/merci`));
    expect(await nombreDeVotes(numero)).toBe(2);
  } finally {
    await supprimerVotant(numero);
    await contexte.close();
  }
});

test('14 · un code faux sans JavaScript revient sur la page avec le message exact', async ({
  browser,
}) => {
  const numero = numeroUnique();
  const contexte = await browser.newContext({
    javaScriptEnabled: false,
    extraHTTPHeaders: { 'x-forwarded-for': ipUnique() },
  });
  const page = await contexte.newPage();

  try {
    await page.goto(`/vote/${auto}/numero`);
    await page.getByLabel('Numéro de téléphone').fill(numero);
    await page.getByRole('button', { name: 'Recevoir mon code' }).click();

    await page.getByLabel('Code à six chiffres').fill('000000');
    await page.getByRole('button', { name: 'Valider mon vote' }).click();

    await expect(page.getByRole('alert')).toContainText('Ce code n’est pas le bon');
    expect(await nombreDeVotes(numero)).toBe(0);
  } finally {
    await supprimerVotant(numero);
    await contexte.close();
  }
});

test.describe('recette simplifiée : vote sans code', () => {
  test.beforeAll(async () => {
    await reglerExigeOtp(false);
    await rechauffer(`/vote/${auto}`);
  });
  test.afterAll(async () => {
    await reglerExigeOtp(true);
    await rechauffer(`/vote/${auto}`);
  });

  test('15 · deux interactions suffisent, et aucun code n’est envoyé', async ({ page }) => {
    const numero = numeroUnique();
    try {
      await ouvrirModale(page, auto);
      // Le texte ne promet pas un code qui n'arrivera jamais.
      // Formulation propre à l'édition sans code : on ne promet pas un code
      // qui n'arrivera jamais.
      await expect(page.getByRole('dialog')).toContainText('que tu ne votes qu’une fois');
      await expect(page.getByRole('button', { name: 'Recevoir mon code' })).toHaveCount(0);

      await page.getByLabel('Numéro de téléphone').fill(numero);
      // En mode simplifié, le bouton de la modale porte le même libellé que
      // celui de la fiche : on vise celui de la modale.
      await page.getByRole('dialog').getByRole('button', { name: /^voter pour/i }).click();

      await expect(page.getByRole('heading', { name: 'Merci !' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Entre le code reçu' })).toHaveCount(0);
      expect(await nombreDeVotes(numero)).toBe(1);
    } finally {
      await supprimerVotant(numero);
    }
  });

  test('16 · la règle d’unicité tient toujours, sans code', async ({ page }) => {
    const numero = numeroUnique();
    try {
      const ip = await ouvrirModale(page, auto);
      await page.getByLabel('Numéro de téléphone').fill(numero);
      await page.getByRole('dialog').getByRole('button', { name: /^voter pour/i }).click();
      await expect(page.getByRole('heading', { name: 'Merci !' })).toBeVisible();

      const reponse = await page.request.post('/api/vote/otp', {
        data: { slug: auto, numero },
        headers: { 'x-forwarded-for': ip },
      });
      expect(reponse.status()).toBe(400);
      expect((await reponse.json()).message).toMatch(/déjà voté/i);
      expect(await nombreDeVotes(numero)).toBe(1);
    } finally {
      await supprimerVotant(numero);
    }
  });

  test('17 · sans JavaScript non plus, la saisie du numéro vaut vote', async ({ browser }) => {
    const numero = numeroUnique();
    const contexte = await browser.newContext({
      javaScriptEnabled: false,
      extraHTTPHeaders: { 'x-forwarded-for': ipUnique() },
    });
    const page = await contexte.newPage();
    try {
      await page.goto(`/vote/${auto}`);
      await page.getByRole('button', { name: /^voter pour/i }).first().click();
      await expect(page).toHaveURL(new RegExp(`/vote/${auto}/numero`));

      await page.getByLabel('Numéro de téléphone').fill(numero);
      await page.getByRole('button', { name: /^voter pour/i }).first().click();

      await expect(page).toHaveURL(new RegExp(`/vote/${auto}/merci`));
      expect(await nombreDeVotes(numero)).toBe(1);
    } finally {
      await supprimerVotant(numero);
      await contexte.close();
    }
  });
});
