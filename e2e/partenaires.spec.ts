import { expect, test, type Page } from '@playwright/test';
import { connecterAdmin } from './aide-admin';
import { base, fermerBase } from './aide-vote';

/** Gestion des partenaires : une seule liste, ses logos, son ordre. Les
 *  écritures touchent une table partagée, donc le parcours nettoie derrière lui
 *  et tourne une seule fois, sur mobile. */

const NOM = 'Partenaire d’essai e2e';
const NOM2 = 'Partenaire renommé e2e';

/** Un PNG 8 × 8, pour essayer le téléversement de logo. */
const PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR4nGN4xlCHFTEMLQkA4MZZAcIaM6MAAAAASUVORK5CYII=';

test.describe.configure({ mode: 'serial' });

async function nettoyer() {
  await base()`delete from partenaires where nom in (${NOM}, ${NOM2})`;
}

test.beforeAll(nettoyer);
test.afterAll(async () => {
  await nettoyer();
  await fermerBase();
});

/** La ligne d'un partenaire dans un tableau, par son nom. */
function ligne(page: Page, nom: string) {
  return page.getByRole('row').filter({ hasText: nom });
}

test('créer un partenaire, régler son rôle et son logo, l’afficher sur le site', async ({
  page,
}) => {
  await connecterAdmin(page);
  await page.goto('/admin/partenaires');

  // Création dans la liste.
  // Le titre « Ajouter un partenaire » est hors du formulaire : on cadre sur
  // le formulaire qui porte le bouton d'envoi.
  const creation = page.locator('form').filter({ has: page.getByRole('button', { name: /ajouter à la liste/i }) });
  await creation.getByLabel('Nom', { exact: true }).fill(NOM);
  await creation.getByLabel('Site').fill('https://exemple.ci');
  await creation.getByLabel('Rôle affiché').fill('Marraine e2e');
  await creation.getByRole('button', { name: /ajouter à la liste/i }).click();
  await expect(page.getByText(new RegExp(`« ${NOM} » ajouté à la liste`))).toBeVisible();

  // Une adresse de site hostile est refusée.
  await ligne(page, NOM).getByRole('link', { name: 'Modifier' }).click();
  const fiche = page.getByRole('region', { name: new RegExp(`Modifier ${NOM}`) });
  await fiche.getByLabel('Site').fill('javascript:alert(1)');
  await fiche.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByRole('alert')).toContainText(/http:\/\/ ou https:\/\//);

  // Un logo : le fichier doit être réellement servi ensuite.
  await fiche
    .getByLabel(/choisir un logo|remplacer le logo/i)
    .setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: Buffer.from(PNG, 'base64') });
  await fiche.getByRole('button', { name: 'Envoyer' }).click();
  await expect(page.getByText(new RegExp(`Logo de « ${NOM} » à jour`))).toBeVisible();
  const logo = page.getByRole('img', { name: new RegExp(`Logo de ${NOM}`) }).first();
  const source = await logo.getAttribute('src');
  expect(source).toMatch(/dev-media\/partenaires\//);
  expect((await page.request.get(source!)).ok()).toBeTruthy();

  // La liste étant globale, le partenaire figure aussitôt sur l'accueil public.
  await expect(async () => {
    const accueil = await page.request.get('/');
    expect(await accueil.text()).toContain('Marraine e2e');
  }).toPass();
});

test('modifier un partenaire enregistre vraiment, et le site suit', async ({ page }) => {
  // Le parcours d'avant n'éprouvait que le **refus** à la modification : une
  // adresse hostile. Le chemin heureux — celui que l'équipe empruntera tous
  // les jours — n'était vérifié nulle part.
  await connecterAdmin(page);
  await page.goto('/admin/partenaires');
  await ligne(page, NOM).getByRole('link', { name: 'Modifier' }).click();

  const fiche = page.getByRole('region', { name: new RegExp(`Modifier ${NOM}`) });
  await fiche.getByLabel('Nom', { exact: true }).fill(NOM2);
  await fiche.getByLabel('Type').selectOption('media');
  await fiche.getByLabel('Rôle affiché').fill('Média partenaire e2e');
  await fiche.getByLabel('Ordre d’affichage').fill('99');
  await fiche.getByLabel('Site').fill('https://apres.exemple.ci');
  await fiche.getByRole('button', { name: 'Enregistrer' }).click();

  // La confirmation est annoncée, pas seulement affichée.
  await expect(page.getByRole('status')).toContainText(new RegExp(`« ${NOM2} » est à jour`));
  await expect(ligne(page, NOM2)).toBeVisible();

  // Les cinq champs sont bien enregistrés, et pas seulement le nom.
  const [enregistre] = await base()`
    select nom, type, ordre, role_affiche, site_url from partenaires where nom = ${NOM2}`;
  expect(enregistre).toMatchObject({
    nom: NOM2,
    type: 'media',
    ordre: 99,
    role_affiche: 'Média partenaire e2e',
    site_url: 'https://apres.exemple.ci',
  });

  // La liste est globale : le site public porte le nouveau rôle, et plus
  // l'ancien. Sans `invaliderPartenaires()`, il garderait l'ancien une minute.
  await expect(async () => {
    const accueil = await (await page.request.get('/')).text();
    expect(accueil).toContain('Média partenaire e2e');
    expect(accueil).not.toContain('Marraine e2e');
  }).toPass();

  // Un homonyme est refusé : deux fois le même partenaire dans la liste
  // publique serait un défaut visible de tous.
  const creation = page
    .locator('form')
    .filter({ has: page.getByRole('button', { name: /ajouter à la liste/i }) });
  await creation.getByLabel('Nom', { exact: true }).fill(NOM2);
  await creation.getByRole('button', { name: /ajouter à la liste/i }).click();
  await expect(page.getByRole('alert')).toContainText(/figure déjà dans la liste/);
});

test('supprimer un partenaire exige le mot SUPPRIMER', async ({ page }) => {
  await connecterAdmin(page);
  await page.goto('/admin/partenaires');
  await ligne(page, NOM2).getByRole('link', { name: 'Supprimer' }).click();

  await expect(page.getByRole('heading', { name: new RegExp(`Supprimer ${NOM2}`) })).toBeVisible();

  // Sans le mot, rien ne bouge.
  await page.getByRole('button', { name: /supprimer définitivement/i }).click();
  await expect(page.getByRole('alert')).toContainText(/le mot SUPPRIMER/);
  await expect(ligne(page, NOM2)).toBeVisible();

  await page.getByRole('textbox', { name: /saisissez supprimer/i }).fill('SUPPRIMER');
  await page.getByRole('button', { name: /supprimer définitivement/i }).click();
  await expect(page.getByText(new RegExp(`« ${NOM2} » supprimé`))).toBeVisible();
  await expect(ligne(page, NOM2)).toHaveCount(0);
});

test('l’écran tient dans 360 px, tableaux compris', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await connecterAdmin(page);
  await page.goto('/admin/partenaires');

  const { defilement, visible } = await page.evaluate(() => ({
    defilement: document.documentElement.scrollWidth,
    visible: document.documentElement.clientWidth,
  }));
  expect(defilement, 'débordement horizontal de la page').toBeLessThanOrEqual(visible);
});
