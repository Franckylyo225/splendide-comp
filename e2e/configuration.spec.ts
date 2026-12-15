import { expect, test } from '@playwright/test';
import { fermerBase, ipUnique, ouvrirVotes } from './aide-vote';
import { connecterAdmin, fenetreDe, supprimerEditionDEssai } from './aide-admin';

/** L'onglet Configuration : régler une compétition après sa création, et
 *  effacer celle qui n'a jamais existé publiquement.
 *
 *  Jusqu'ici une édition était figée dès l'assistant : on ne pouvait qu'ouvrir
 *  ou fermer les votes « maintenant ». Décaler une ouverture d'une semaine
 *  demandait un accès à la base. */

test.describe.configure({ mode: 'serial' });

/** L'année de l'édition jetable de ce fichier. Distincte de celle qu'utilise
 *  `resultats.spec.ts` (2031) : les deux fichiers ne doivent jamais se
 *  disputer la même ligne. */
const ANNEE_JETABLE = 2032;

test.beforeEach(async ({ page }) => {
  // La connexion est limitée par adresse : sans adresse propre, la suite
  // finirait par se bloquer elle-même.
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': ipUnique() });
  await connecterAdmin(page);
});

test.beforeAll(async () => {
  await supprimerEditionDEssai(ANNEE_JETABLE);
});

test.afterAll(async () => {
  await supprimerEditionDEssai(ANNEE_JETABLE);
  // Les autres fichiers supposent l'édition 2026 en pleine finale : ce
  // fichier déplace sa fenêtre, il la remet.
  await ouvrirVotes(2026);
  await fermerBase();
});

test('1 · déplacer la fermeture ferme les votes, et la rouvrir les rouvre', async ({ page }) => {
  await page.goto('/admin/competition/2026/configuration');
  await expect(page.getByRole('heading', { level: 2, name: 'Configuration' })).toBeVisible();

  const avant = await fenetreDe(2026);
  expect(avant.ouverture_votes, 'l’édition 2026 doit avoir une fenêtre').not.toBeNull();

  // Une fermeture dans le passé : le statut se déduit des dates, donc les
  // votes se ferment sans qu'on presse un autre bouton.
  await page.getByLabel('Fermeture des votes').fill('2026-01-02T12:00');
  await page.getByLabel('Ouverture des votes').fill('2026-01-01T09:00');
  await page.getByRole('button', { name: /enregistrer les réglages/i }).click();

  await expect(page.getByRole('status')).toContainText('Réglages enregistrés');
  await expect(page.getByText(/statut actuel : Votes fermés/)).toBeVisible();

  // Et la carte de l'accueil le dit aussi : une seule vérité, lue partout.
  await page.goto('/admin');
  await expect(page.getByRole('heading', { level: 2, name: /2026/ })).toBeVisible();

  // Puis on la remet où elle était.
  await page.goto('/admin/competition/2026/configuration');
  const iso = (d: Date | null) => (d ? new Date(d).toISOString().slice(0, 16) : '');
  await page.getByLabel('Ouverture des votes').fill(iso(avant.ouverture_votes));
  await page.getByLabel('Fermeture des votes').fill(iso(avant.fermeture_votes));
  await page.getByRole('button', { name: /enregistrer les réglages/i }).click();
  await expect(page.getByText(/statut actuel : Votes ouverts/)).toBeVisible();
});

test('2 · une fenêtre à l’envers est refusée, et la saisie revient', async ({ page }) => {
  await page.goto('/admin/competition/2026/configuration');

  await page.getByLabel('Ouverture des votes').fill('2027-03-01T10:00');
  await page.getByLabel('Fermeture des votes').fill('2027-02-01T10:00');
  await page.getByRole('button', { name: /enregistrer les réglages/i }).click();

  await expect(page.getByRole('alert')).toContainText(/postérieure à l’ouverture/);
  // La personne a tapé deux dates : on ne lui en reprend aucune.
  await expect(page.getByLabel('Ouverture des votes')).toHaveValue('2027-03-01T10:00');

  // Et rien n'a été enregistré : les votes 2026 sont toujours ouverts.
  await page.goto('/admin/competition/2026/configuration');
  await expect(page.getByText(/statut actuel : Votes ouverts/)).toBeVisible();
});

test('3 · un plafond par IP hors bornes est refusé', async ({ page }) => {
  await page.goto('/admin/competition/2026/configuration');

  // Le champ est borné côté navigateur ; la route l'est aussi, parce qu'on
  // peut poster sans passer par la page.
  const reponse = await page.request.post('/admin/actions/competition/2026/configuration', {
    form: { libelle: 'Édition 2026', plafond: '0', ouverture: '', fermeture: '' },
    maxRedirects: 0,
  });
  expect(reponse.status()).toBe(303);
  expect(decodeURIComponent(reponse.headers()['location'] ?? '')).toMatch(/plafond/);
});

test('4 · une compétition en ligne ne se supprime pas', async ({ page }) => {
  await page.goto('/admin/competition/2026/configuration');

  const zone = page.getByRole('region', { name: 'Supprimer la compétition' });
  await expect(zone).toContainText(/Retirez-la du site/);
  await expect(zone.getByRole('button', { name: /supprimer définitivement/i })).toHaveCount(0);
});

test('5 · un brouillon se supprime, avec le mot à écrire', async ({ page }) => {
  // Une édition jetable, créée par l'assistant comme l'équipe le ferait.
  await page.goto('/admin/competition/nouvelle');
  await page.getByLabel('Année').fill(String(ANNEE_JETABLE));
  await page.getByLabel('Nom de la compétition').fill(`Édition ${ANNEE_JETABLE}`);
  await page.getByRole('button', { name: /enregistrer et continuer/i }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/competition/${ANNEE_JETABLE}/finalistes`));

  await page.goto(`/admin/competition/${ANNEE_JETABLE}/configuration`);
  const zone = page.getByRole('region', { name: 'Supprimer la compétition' });
  await expect(zone).toContainText(/Définitif/);

  // Sans le mot, rien ne part.
  await zone.getByLabel(/saisissez supprimer/i).fill('oui');
  await zone.getByRole('button', { name: /supprimer définitivement/i }).click();
  await expect(page.getByRole('alert')).toContainText(/Saisissez SUPPRIMER/);

  // La casse n'a pas d'importance, comme partout ailleurs.
  await page
    .getByRole('region', { name: 'Supprimer la compétition' })
    .getByLabel(/saisissez supprimer/i)
    .fill('supprimer');
  await page
    .getByRole('region', { name: 'Supprimer la compétition' })
    .getByRole('button', { name: /supprimer définitivement/i })
    .click();

  await expect(page).toHaveURL(/\/admin\?/);
  // Visé par son texte : l'accueil porte déjà un `role=status`, celui des
  // garde-fous désactivés pendant la recette.
  await expect(page.getByText(`Compétition ${ANNEE_JETABLE} supprimée.`)).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: `Édition ${ANNEE_JETABLE}` })).toHaveCount(0);
});

test('6 · l’onglet Configuration tient à 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/admin/competition/2026/configuration');

  const { defilement, visible } = await page.evaluate(() => ({
    defilement: document.documentElement.scrollWidth,
    visible: document.documentElement.clientWidth,
  }));
  expect(defilement, 'débordement horizontal').toBeLessThanOrEqual(visible);
});
