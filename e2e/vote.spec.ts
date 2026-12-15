import { expect, test, type Browser, type Page } from '@playwright/test';
import { attendreTexte, attendreVote, effacerVotesDEssai, fermerBase, fermerVotes, ipUnique, ouvrirVotes, retirerDuSite, slugsFinalistes, votesAVenir, votesRecus } from './aide-vote';

/** Le parcours de vote : le cœur du site.
 *
 *  Une voix par **appareil** et par jour, toutes catégories confondues. L'appareil est un
 *  cookie signé posé par le serveur au premier passage, donc **un contexte de
 *  navigateur neuf est un appareil neuf** — c'est ce qui donne aux parcours
 *  leur isolation, et c'est aussi ce qui permet d'éprouver la règle : deux
 *  contextes derrière la même adresse IP doivent tous les deux pouvoir voter.
 *
 *  Ces parcours écrivent en base et changent l'état de l'édition : ils sont
 *  sérialisés et joués une seule fois, sur mobile.
 */

test.describe.configure({ mode: 'serial' });

let finalistes: { slug: string; categorie: string }[] = [];

test.beforeAll(async () => {
  finalistes = await slugsFinalistes();
  expect(finalistes.length, 'le jeu de données --demo est requis').toBeGreaterThan(1);
});

test.beforeEach(async () => {
  await effacerVotesDEssai();
  await ouvrirVotes();
  // Et on **attend** que la fiche serve l'édition rouverte. Sans cela, le
  // service de vote lit une fiche encore en cache — fermée par le parcours
  // précédent — et refuse la première voix par `votes_fermes`. L'écriture en
  // base ne suffit pas : c'est le cache que le vote consulte.
  await attendreVote(finalistes[0].slug, true);
});

test.afterAll(async () => {
  await effacerVotesDEssai();
  await ouvrirVotes();
  await fermerBase();
});

/** Deux finalistes de catégories différentes : de quoi éprouver la règle par
 *  catégorie sans supposer l'ordre du jeu de données. */
function deuxCategories() {
  const premiere = finalistes[0];
  const autre = finalistes.find((f) => f.categorie !== premiere.categorie);
  expect(autre, 'il faut deux catégories dans le jeu de données').toBeTruthy();
  return { premiere, autre: autre! };
}

/** Rouvre les votes **et** attend que le cache de page l'ait vu.
 *
 *  À appeler à la fin de tout parcours qui change l'état de l'édition : sans
 *  cela, le parcours suivant trouve une fiche encore servie depuis le cache,
 *  sans bouton Voter. Les lectures sont mises en cache (CACHE_TTL=1 s en
 *  recette) et servies pendant leur régénération. */
async function remettreEnEtat(slug: string) {
  await ouvrirVotes();
  await attendreVote(slug, true);
}

/** Un appareil neuf : contexte vierge, et son IP à lui. */
async function nouvelAppareil(navigateur: Browser, ip = ipUnique()) {
  const contexte = await navigateur.newContext({
    viewport: { width: 390, height: 844 },
    extraHTTPHeaders: { 'x-forwarded-for': ip },
  });
  return { contexte, page: await contexte.newPage() };
}

/** Le succès, et lui seul. Attention : « Merci d'avoir participé ! » est le
 *  message de **refus** quand les votes viennent de fermer — une recherche sur
 *  « merci » confondrait les deux. */
async function attendreLeSucces(page: Page) {
  await expect(page.getByText(/est enregistré/i).first()).toBeVisible();
}

async function voterDepuisLaFiche(page: Page, slug: string) {
  await page.goto(`/vote/${slug}`);
  await page.getByRole('button', { name: /voter pour/i }).first().click();
}

test('1 · voter en un clic, et la voix est comptée', async ({ browser }) => {
  const { premiere } = deuxCategories();
  const avant = await votesRecus(premiere.slug);
  const { contexte, page } = await nouvelAppareil(browser);

  await voterDepuisLaFiche(page, premiere.slug);
  await attendreLeSucces(page);

  expect(await votesRecus(premiere.slug)).toBe(avant + 1);
  await contexte.close();
});

test('2 · le vote fonctionne entièrement sans JavaScript', async ({ browser }) => {
  // C'est le chemin de référence : la version avec script ne fait que
  // l'habiller d'une modale, elle ne le remplace pas.
  const { premiere } = deuxCategories();
  const avant = await votesRecus(premiere.slug);

  const contexte = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
    extraHTTPHeaders: { 'x-forwarded-for': ipUnique() },
  });
  const page = await contexte.newPage();

  await page.goto(`/vote/${premiere.slug}`);
  await page.getByRole('button', { name: /voter pour/i }).first().click();
  await expect(page).toHaveURL(new RegExp(`/vote/${premiere.slug}/merci`));

  expect(await votesRecus(premiere.slug)).toBe(avant + 1);
  await contexte.close();
});

test('3 · deuxième vote du jour sur la même fiche : refusé', async ({ browser }) => {
  const { premiere } = deuxCategories();
  const { contexte, page } = await nouvelAppareil(browser);

  await voterDepuisLaFiche(page, premiere.slug);
  await attendreLeSucces(page);

  const apresLePremier = await votesRecus(premiere.slug);

  // Même appareil, même fiche, même jour.
  await page.goto(`/vote/${premiere.slug}`);
  await expect(page.getByText(/déjà voté/i).first()).toBeVisible();
  expect(await votesRecus(premiere.slug)).toBe(apresLePremier);

  await contexte.close();
});

test('4 · le même jour, l’autre catégorie est refusée elle aussi', async ({ browser }) => {
  // Le changement de règle du 15/12/2026. Jusque-là cette deuxième voix
  // passait : l'unicité regardait la catégorie, donc un appareil disposait
  // d'une voix Autodidacte **et** d'une voix Diplômée chaque jour. Désormais
  // il n'en a qu'une, et c'est celle qu'il a déjà dépensée.
  const { premiere, autre } = deuxCategories();
  const { contexte, page } = await nouvelAppareil(browser);

  await voterDepuisLaFiche(page, premiere.slug);
  await attendreLeSucces(page);

  const avantAutre = await votesRecus(autre.slug);
  await page.goto(`/vote/${autre.slug}`);
  await expect(page.getByText(/déjà voté/i).first()).toBeVisible();

  // Et le chemin sans JavaScript ne doit pas non plus la laisser passer : la
  // page peut mentir, la base jamais.
  //
  // On poste **directement**, sans passer par le bouton. Cliquer sur « Voter »
  // ici ne tenait que par un cache en retard : une fiche correctement
  // rafraîchie n'affiche plus ce bouton, le clic attendait alors soixante
  // secondes, et le test échouait une fois sur deux. Il ne mesurait pas le
  // refus du serveur, il mesurait la fraîcheur du cache.
  const refus = await page.request.post(`/vote/${autre.slug}/voter`);
  expect(refus.ok()).toBe(true); // redirigé vers la fiche, pas une erreur
  expect(await votesRecus(autre.slug)).toBe(avantAutre);

  await contexte.close();
});

test('5 · deux appareils derrière la même IP votent tous les deux', async ({ browser }) => {
  // LE scénario de la refonte. Chez un opérateur mobile ivoirien, des milliers
  // d'abonnés sortent par la même adresse : quand l'unicité portait sur l'IP,
  // la deuxième votante du réseau se voyait refuser sa voix.
  const { premiere } = deuxCategories();
  const memeIp = ipUnique();
  const avant = await votesRecus(premiere.slug);

  const a = await nouvelAppareil(browser, memeIp);
  const b = await nouvelAppareil(browser, memeIp);

  await voterDepuisLaFiche(a.page, premiere.slug);
  await attendreLeSucces(a.page);

  await voterDepuisLaFiche(b.page, premiere.slug);
  await attendreLeSucces(b.page);

  expect(await votesRecus(premiere.slug)).toBe(avant + 2);

  await a.contexte.close();
  await b.contexte.close();
});

test('6 · deux appuis simultanés : la base n’en garde qu’un', async ({ browser }) => {
  // L'unicité est portée par l'index partiel `votes_unicite`, pas par la
  // vérification applicative : deux requêtes concurrentes la franchissent
  // toutes les deux, et c'est la base qui tranche.
  const { premiere } = deuxCategories();
  const avant = await votesRecus(premiere.slug);
  const { contexte, page } = await nouvelAppareil(browser);

  // Un premier passage pour que le cookie d'appareil soit posé.
  await page.goto(`/vote/${premiere.slug}`);

  const appel = () =>
    page.evaluate(
      (slug) =>
        fetch('/api/vote', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ slug }),
        }).then((r) => r.status),
      premiere.slug,
    );

  const [un, deux] = await Promise.all([appel(), appel()]);
  expect([un, deux].filter((s) => s === 200)).toHaveLength(1);
  expect(await votesRecus(premiere.slug)).toBe(avant + 1);

  await contexte.close();
});

test('7 · votes fermés pendant le parcours : interruption propre', async ({ browser }) => {
  const { premiere } = deuxCategories();
  const { contexte, page } = await nouvelAppareil(browser);

  await page.goto(`/vote/${premiere.slug}`);
  const avant = await votesRecus(premiere.slug);

  // Les votes ferment alors que la page est déjà ouverte.
  await fermerVotes();
  await attendreVote(premiere.slug, false);

  const refus = await page.evaluate(
    (slug) =>
      fetch('/api/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug }),
      }).then(async (r) => ({ statut: r.status, corps: await r.json() })),
    premiere.slug,
  );

  expect(refus.statut).toBe(400);
  expect(refus.corps.code).toBe('votes_fermes');
  expect(await votesRecus(premiere.slug)).toBe(avant);

  await contexte.close();
  await remettreEnEtat(premiere.slug);
});

test('8 · votes pas encore ouverts : le bouton annonce la date', async ({ browser }) => {
  const { premiere } = deuxCategories();
  await votesAVenir();
  await attendreVote(premiere.slug, false);

  const { contexte, page } = await nouvelAppareil(browser);
  await page.goto(`/vote/${premiere.slug}`);
  await expect(page.getByRole('button', { name: /voter pour/i })).toHaveCount(0);
  await expect(page.getByText(/votes ouvrent|bientôt/i).first()).toBeVisible();

  await contexte.close();
  await remettreEnEtat(premiere.slug);
});

test('9 · édition retirée du site : plus aucun vote ne passe', async ({ browser }) => {
  const { premiere } = deuxCategories();
  const { contexte, page } = await nouvelAppareil(browser);
  await page.goto(`/vote/${premiere.slug}`);
  const avant = await votesRecus(premiere.slug);

  await retirerDuSite();
  await attendreVote(premiere.slug, false);

  const refus = await page.evaluate(
    (slug) =>
      fetch('/api/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug }),
      }).then(async (r) => ({ statut: r.status, corps: await r.json() })),
    premiere.slug,
  );

  expect(refus.statut).toBe(400);
  expect(refus.corps.code).toBe('votes_fermes');
  expect(await votesRecus(premiere.slug)).toBe(avant);

  await contexte.close();
  await remettreEnEtat(premiere.slug);
});

test('10 · réseau coupé : le vote n’est pas enregistré, et on le dit', async ({ browser }) => {
  const { premiere } = deuxCategories();
  const { contexte, page } = await nouvelAppareil(browser);
  await page.goto(`/vote/${premiere.slug}`);
  const avant = await votesRecus(premiere.slug);

  await page.route('**/api/vote', (route) => route.abort('internetdisconnected'));
  await page.getByRole('button', { name: /voter pour/i }).first().click();

  await expect(page.getByText(/connexion|réessay|hors ligne/i).first()).toBeVisible();
  expect(await votesRecus(premiere.slug)).toBe(avant);

  await contexte.close();
});

test('11 · un client qui ne garde pas son cookie ne vote pas', async ({ playwright }) => {
  // LE scénario qu'un captcha ne couvrirait pas : le vote fonctionne sans
  // JavaScript, donc un script emprunterait ce chemin-là et ne produirait
  // jamais de jeton de captcha. Ce qui le tient, c'est l'exigence d'un
  // appareil **reconnu** : sans cookie conservé, le middleware en fabrique un
  // neuf à chaque requête, et le vote est refusé.
  const { premiere } = deuxCategories();
  const avant = await votesRecus(premiere.slug);
  const ip = ipUnique();

  // Un **contexte neuf à chaque appel** : c'est ce que fait un script qui
  // n'enregistre pas les cookies. Un contexte réutilisé garderait le cookie
  // posé par la première réponse, et la deuxième requête voterait
  // légitimement — ce qui est le comportement voulu, mais pas ce qu'on
  // éprouve ici.
  for (let i = 0; i < 5; i++) {
    const sansCookie = await playwright.request.newContext({
      baseURL: process.env.PW_BASE_URL ?? 'http://127.0.0.1:3010',
      extraHTTPHeaders: { 'x-forwarded-for': ip },
    });
    const reponse = await sansCookie.post(`/vote/${premiere.slug}/voter`);
    expect(reponse.ok()).toBe(true); // redirigé vers la fiche, pas une erreur
    await sansCookie.dispose();
  }

  expect(await votesRecus(premiere.slug), 'aucune voix sans cookie conservé').toBe(avant);

  // Et par la route JSON, même refus, avec un message qui dit quoi faire.
  const json = await playwright.request.newContext({
    baseURL: process.env.PW_BASE_URL ?? 'http://127.0.0.1:3010',
    extraHTTPHeaders: { 'x-forwarded-for': ip },
  });
  const reponse = await json.post('/api/vote', { data: { slug: premiere.slug } });
  expect(reponse.status()).toBe(400);
  expect((await reponse.json()).code).toBe('appareil_manquant');
  await json.dispose();

  expect(await votesRecus(premiere.slug)).toBe(avant);
});

test('12 · le compteur public suit le vote', async ({ browser, page }) => {
  // Les compteurs sont publics depuis le 15/12/2026. Deux choses à vérifier :
  // que le nombre apparaît, et qu'il bouge — un compteur figé serait pire
  // qu'aucun compteur, puisque personne ne saurait qu'il ment.
  const { premiere } = deuxCategories();
  const avant = await votesRecus(premiere.slug);

  const { contexte, page: votante } = await nouvelAppareil(browser);
  await voterDepuisLaFiche(votante, premiere.slug);
  await attendreLeSucces(votante);
  await contexte.close();

  const apres = avant + 1;
  expect(await votesRecus(premiere.slug)).toBe(apres);

  // La liste porte le compteur de chaque finaliste.
  await attendreTexte('/edition/2026/finalistes', `${apres} voix`);

  // Et la fiche y ajoute la part de sa catégorie, qui ne peut dépasser 100 %.
  await page.goto(`/vote/${premiere.slug}`);
  const part = await page.getByText(/% des voix/).textContent();
  const pourcent = Number(part?.match(/(\d+)/)?.[1]);
  expect(pourcent).toBeGreaterThan(0);
  expect(pourcent).toBeLessThanOrEqual(100);
});

test('13 · aucun rang n’est annoncé pendant le vote', async ({ page }) => {
  // Le score final n'est pas le nombre de voix : le jury en porte une part,
  // et les notes ne sont saisies qu'après la clôture. Afficher « 2e » pendant
  // le vote annoncerait un résultat qui n'est pas encore calculé.
  const { premiere } = deuxCategories();
  await page.goto(`/vote/${premiere.slug}`);
  const texte = (await page.locator('body').textContent()) ?? '';
  expect(texte).not.toMatch(/\b\d+(?:er|re|e)\s+(?:sur|de la catégorie|position)/i);
  expect(texte).not.toMatch(/\bclassement en direct\b/i);
});
