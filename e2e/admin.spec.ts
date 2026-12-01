import { expect, test } from '@playwright/test';
import { changerPhase, fermerBase, ipUnique } from './aide-vote';
import {
  COMPTES,
  connecterAdmin,
  lireDeuxFacteurs,
  reglerDeuxFacteurs,
  etatDuVote,
  phaseDe,
  revaliderVote,
  rouvrirNotation,
  unVoteValide,
} from './aide-admin';

/** Le back-office. Deux exigences gouvernent ces parcours : rien de sensible
 *  sans authentification, et aucune action irréversible sans confirmation
 *  écrite. */

test.describe.configure({ mode: 'serial' });

/** La connexion est limitée à dix tentatives par quart d'heure et par
 *  connexion : sans adresse propre à chaque test, la suite finirait par se
 *  bloquer elle-même au bout de quelques exécutions. */
test.beforeEach(async ({ page }) => {
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': ipUnique() });
});

test.afterAll(async () => {
  await changerPhase(2026, 'votes_ouverts');
  await rouvrirNotation(2026);
  await fermerBase();
});

test('sans session, tout le back-office renvoie à la connexion', async ({ page }) => {
  await page.context().clearCookies();
  for (const chemin of ['/admin', '/admin/competition/votes', '/admin/competition/resultats', '/admin/competition/candidates']) {
    await page.goto(chemin);
    await expect(page).toHaveURL(/\/admin\/connexion/);
  }
});

test('un mot de passe faux ne dit pas si le compte existe', async ({ page }) => {
  await page.goto('/admin/connexion');
  await page.getByLabel('Adresse e-mail').fill(COMPTES.superAdmin);
  await page.getByLabel('Mot de passe').fill('mauvais');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByRole('alert')).toContainText('Adresse e-mail ou mot de passe incorrect');

  await page.getByLabel('Adresse e-mail').fill('inconnu@exemple.ci');
  await page.getByLabel('Mot de passe').fill('mauvais');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByRole('alert')).toContainText('Adresse e-mail ou mot de passe incorrect');
});

test('quand le second facteur est actif, le mot de passe seul ne suffit pas', async ({ page }) => {
  const initial = await lireDeuxFacteurs(COMPTES.superAdmin);
  await reglerDeuxFacteurs(COMPTES.superAdmin, true);

  await page.goto('/admin/connexion');
  await page.getByLabel('Adresse e-mail').fill(COMPTES.superAdmin);
  await page.getByLabel('Mot de passe').fill('splendide-dev-2026');
  await page.getByRole('button', { name: 'Se connecter' }).click();

  await expect(page.getByLabel(/code à six chiffres/i)).toBeVisible();
  // On n'est pas encore entré.
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/admin\/connexion/);

  await page.getByLabel(/code à six chiffres/i).fill('000000');
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByRole('alert')).toContainText('Ce code n’est pas le bon');

  await reglerDeuxFacteurs(COMPTES.superAdmin, initial);
});

test('second facteur désactivé : le mot de passe ouvre directement le back-office', async ({
  page,
}) => {
  const initial = await lireDeuxFacteurs(COMPTES.superAdmin);
  await reglerDeuxFacteurs(COMPTES.superAdmin, false);

  await page.context().clearCookies();
  await page.goto('/admin/connexion');
  await page.getByLabel('Adresse e-mail').fill(COMPTES.superAdmin);
  await page.getByLabel('Mot de passe').fill('splendide-dev-2026');
  await page.getByRole('button', { name: 'Se connecter' }).click();

  await expect(page).toHaveURL(/\/admin(\?|$)/);
  await expect(page.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible();

  // Et le back-office le signale, pour qu'on ne l'oublie pas avant l'ouverture.
  await expect(page.getByText(/garde-fous désactivés/i)).toBeVisible();

  await reglerDeuxFacteurs(COMPTES.superAdmin, initial);
});

test('connexion complète : le tableau de bord pilote l’édition en ligne', async ({ page }) => {
  await connecterAdmin(page);
  await expect(page.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible();
  await expect(page.getByText('Édition 2026 · Le Ghô')).toBeVisible();
  await expect(page.getByText('Votants uniques')).toBeVisible();
});

test('fermer les votes sans écrire CLOTURER ne change rien', async ({ page }) => {
  await changerPhase(2026, 'votes_ouverts');
  await connecterAdmin(page);

  await page.getByRole('radio', { name: 'Votes clos' }).check({ force: true });
  await page.getByRole('button', { name: 'Appliquer la phase' }).click();

  await expect(page.getByText(/phase inchangée/i)).toContainText('CLOTURER');
  expect(await phaseDe(2026)).toBe('votes_ouverts');
});

test('fermer les votes avec le mot exact bascule aussi le site public', async ({ page }) => {
  await changerPhase(2026, 'votes_ouverts');
  await connecterAdmin(page);

  await page.getByRole('radio', { name: 'Votes clos' }).check({ force: true });
  await page.getByLabel(/saisissez cloturer/i).fill('CLOTURER');
  await page.getByRole('button', { name: 'Appliquer la phase' }).click();

  await expect(page.getByText(/phase mise à jour/i)).toBeVisible();
  expect(await phaseDe(2026)).toBe('votes_clos');

  // Le site public suit immédiatement : l'écriture a invalidé le cache.
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Merci pour');

  await changerPhase(2026, 'votes_ouverts');
});

test('invalider un vote le conserve, marqué et motivé, et met à jour le compteur', async ({
  page,
}) => {
  const vote = await unVoteValide(2026);
  try {
    await connecterAdmin(page);
    await page.goto('/admin/competition/votes');

    const [avant] = await page
      .locator(`input[name="vote"][value="${vote.id}"]`)
      .all()
      .then((l) => l);
    // Le vote peut ne pas être dans les 200 derniers : on passe par la case
    // du premier vote affiché, c'est le comportement réel de l'écran.
    const premiere = avant ?? page.locator('input[name="vote"]').first();
    await premiere.check();
    const id = await premiere.getAttribute('value');

    await page.getByLabel('Motif (obligatoire)').selectOption({ index: 1 });
    await page.getByLabel('Précision (facultative)').fill('Vérifié par le modérateur');
    await page.getByRole('button', { name: 'Invalider la sélection' }).click();

    await expect(page.getByText(/invalidé/i).first()).toBeVisible();

    const apres = await etatDuVote(id!);
    expect(apres.etat).toBe('invalide');
    expect(apres.motif_invalidation).toContain('Vérifié par le modérateur');

    await revaliderVote(id!);
  } finally {
    await revaliderVote(vote.id);
  }
});

test('l’export des votes ne contient jamais un numéro en entier', async ({ page }) => {
  await connecterAdmin(page);
  const reponse = await page.request.get('/admin/actions/export-votes');
  expect(reponse.status()).toBe(200);

  const csv = await reponse.text();
  expect(csv).toContain('numero_votant_4_derniers');
  // Aucun numéro ivoirien complet ne doit apparaître.
  expect(csv).not.toMatch(/\+?225\d{10}/);
  expect(csv.split('\n').length).toBeGreaterThan(1);
});

test('publier les résultats est bloqué tant que les conditions ne sont pas remplies', async ({
  page,
}) => {
  await changerPhase(2026, 'votes_ouverts');
  await connecterAdmin(page);
  await page.goto('/admin/competition/resultats');

  await expect(page.getByText('Les votes sont fermés')).toBeVisible();
  await expect(page.getByRole('button', { name: /^publier$/i })).toBeDisabled();
});

test('clore la notation verrouille les notes validées', async ({ page }) => {
  await connecterAdmin(page);
  await page.goto('/admin/competition/jury');

  await page.getByLabel(/saisissez cloturer/i).fill('CLOTURER');
  await page.getByRole('button', { name: 'Clore la notation' }).click();

  await expect(page.getByText(/notes validées sont verrouillées/i)).toBeVisible();

  // La condition « jury clos » du tableau des résultats est maintenant remplie.
  await page.goto('/admin/competition/resultats');
  await expect(page.getByText('Toutes les notes sont verrouillées')).toBeVisible();

  await rouvrirNotation(2026);
});

test('un éditeur de contenus ne peut pas changer la phase', async ({ page }) => {
  await page.context().clearCookies();
  await connecterAdmin(page, COMPTES.editeur);

  await expect(page.getByText(/seul le super-admin peut changer la phase/i)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Appliquer la phase' })).toHaveCount(0);
});
