import { expect, test, type Page } from '@playwright/test';
import {
  codePour,
  connecterAdmin,
  COMPTES,
  MOT_DE_PASSE,
  secretDeuxFacteurs,
  supprimerCompte,
} from './aide-admin';
import { fermerBase, ipUnique } from './aide-vote';

/** Les paramètres du back-office : les comptes, le sien, la sécurité.
 *
 *  Deux exigences gouvernent ces parcours : personne ne doit pouvoir se mettre
 *  dehors tout seul, et couper un accès doit couper l'accès **tout de suite**,
 *  pas à l'expiration du cookie. Ils écrivent en base et sont joués une seule
 *  fois, sur mobile.
 */

/** Un PNG 8 × 8 rose, pour essayer le téléversement de photo. */
const PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR4nGN4xlCHFTEMLQkA4MZZAcIaM6MAAAAASUVORK5CYII=';

const ESSAI = 'essai.parametres@goulico.ci';
const ESSAI_RENOMME = 'essai.renomme@goulico.ci';
const NOUVEAU_MOT_DE_PASSE = 'essai-parametres-change-2026';

test.describe.configure({ mode: 'serial' });

/** Une adresse par test : la connexion est limitée à dix tentatives par quart
 *  d'heure et par connexion. */
test.beforeEach(async ({ page }) => {
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': ipUnique() });
});

test.afterAll(async () => {
  await supprimerCompte(ESSAI);
  await supprimerCompte(ESSAI_RENOMME);
  await fermerBase();
});

/** La ligne du compte d'essai dans la liste. */
function ligneDEssai(page: Page, email = ESSAI) {
  return page.getByRole('row').filter({ hasText: email });
}

test('un super-admin crée un compte et change son rôle depuis la liste', async ({ page }) => {
  await supprimerCompte(ESSAI);
  await supprimerCompte(ESSAI_RENOMME);
  await connecterAdmin(page);
  await page.goto('/admin/parametres?onglet=utilisateurs');

  await page.getByRole('textbox', { name: 'Nom', exact: true }).fill('Compte d’essai');
  await page.getByRole('textbox', { name: 'Adresse e-mail' }).fill(ESSAI);
  await page.getByLabel('Mot de passe initial').fill(MOT_DE_PASSE);
  await page.getByRole('button', { name: /créer le compte/i }).click();

  await expect(page.getByText(new RegExp(`Compte créé pour ${ESSAI}`))).toBeVisible();
  await expect(ligneDEssai(page).getByLabel(/^Rôle de/)).toHaveValue('editeur');
  await expect(ligneDEssai(page).getByText('jamais')).toBeVisible();

  // La même adresse ne sert pas deux fois.
  await page.getByRole('textbox', { name: 'Nom', exact: true }).fill('Doublon');
  await page.getByRole('textbox', { name: 'Adresse e-mail' }).fill(ESSAI);
  await page.getByLabel('Mot de passe initial').fill(MOT_DE_PASSE);
  await page.getByRole('button', { name: /créer le compte/i }).click();
  await expect(page.getByRole('alert')).toContainText(/utilise déjà cette adresse/i);

  // Le rôle se change sur place : c'est le réglage le plus courant.
  await ligneDEssai(page)
    .getByLabel(/^Rôle de/)
    .selectOption('moderateur');
  await ligneDEssai(page).getByRole('button', { name: 'Changer' }).click();
  await expect(page.getByText(/est désormais Modérateur des votes/i)).toBeVisible();
  await expect(ligneDEssai(page).getByLabel(/^Rôle de/)).toHaveValue('moderateur');

  // Son propre rôle, en revanche, ne se touche pas, et on ne se supprime pas.
  const maLigne = page.getByRole('row').filter({ hasText: COMPTES.superAdmin });
  await expect(maLigne.getByLabel(/^Rôle de/)).toBeDisabled();
  await expect(maLigne.getByRole('link', { name: 'Supprimer' })).toHaveCount(0);
  await expect(maLigne.getByText('votre compte')).toBeVisible();
});

test('la fiche d’un compte modifie son identité et son rôle', async ({ page }) => {
  await connecterAdmin(page);
  await page.goto('/admin/parametres?onglet=utilisateurs');
  await ligneDEssai(page).getByRole('link', { name: 'Modifier' }).click();

  // Le formulaire de création porte les mêmes étiquettes : on travaille dans
  // la fiche, qui est une région nommée.
  const fiche = page.getByRole('region', { name: /Modifier Compte d’essai/ });
  await expect(fiche).toBeVisible();
  await fiche.getByLabel('Nom', { exact: true }).fill('Compte renommé');
  await fiche.getByLabel('Adresse e-mail').fill(ESSAI_RENOMME);
  await fiche.getByRole('button', { name: 'Enregistrer' }).click();

  await expect(page.getByText(/Compte renommé est à jour/)).toBeVisible();
  await expect(ligneDEssai(page, ESSAI_RENOMME)).toBeVisible();

  // Une adresse déjà prise est refusée, et la fiche reste ouverte dessus.
  await ligneDEssai(page, ESSAI_RENOMME).getByRole('link', { name: 'Modifier' }).click();
  const fiche2 = page.getByRole('region', { name: /Modifier Compte renommé/ });
  await fiche2.getByLabel('Adresse e-mail').fill(COMPTES.superAdmin);
  await fiche2.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByRole('alert')).toContainText(/déjà utilisée par un autre compte/i);
  await expect(page.getByRole('region', { name: /Modifier Compte renommé/ })).toBeVisible();
});

test('un accès coupé est coupé tout de suite, même avec une session ouverte', async ({
  browser,
}) => {
  const contexteEssai = await browser.newContext({
    extraHTTPHeaders: { 'x-forwarded-for': ipUnique() },
  });
  const essai = await contexteEssai.newPage();
  await connecterAdmin(essai, ESSAI_RENOMME);
  await expect(essai.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible();

  // Pendant que sa session est ouverte, un super-admin lui coupe l'accès.
  const contexteAdmin = await browser.newContext({
    extraHTTPHeaders: { 'x-forwarded-for': ipUnique() },
  });
  const admin = await contexteAdmin.newPage();
  await connecterAdmin(admin);
  await admin.goto('/admin/parametres?onglet=utilisateurs');
  await ligneDEssai(admin, ESSAI_RENOMME).getByRole('link', { name: 'Modifier' }).click();
  await admin.getByRole('button', { name: /couper l’accès/i }).click();
  await expect(admin.getByText(/n’a plus accès au back-office/i)).toBeVisible();

  // Sa session ne vaut plus rien, sans attendre l'expiration du cookie.
  await essai.goto('/admin/parametres');
  await expect(essai).toHaveURL(/\/admin\/connexion/);

  // Et il ne peut plus se reconnecter.
  await essai.getByLabel('Adresse e-mail').fill(ESSAI_RENOMME);
  await essai.getByLabel('Mot de passe').fill(MOT_DE_PASSE);
  await essai.getByRole('button', { name: 'Se connecter' }).click();
  await expect(essai).toHaveURL(/\/admin\/connexion/);

  // Rétablissement, depuis la fiche à nouveau.
  await admin.goto('/admin/parametres?onglet=utilisateurs');
  await ligneDEssai(admin, ESSAI_RENOMME).getByRole('link', { name: 'Modifier' }).click();
  await admin.getByRole('button', { name: /rétablir l’accès/i }).click();
  await expect(admin.getByText(/peut se reconnecter/i)).toBeVisible();

  await contexteEssai.close();
  await contexteAdmin.close();
});

test('chacun gère son profil, sa photo et son mot de passe', async ({ page }) => {
  await connecterAdmin(page, ESSAI_RENOMME);
  await page.goto('/admin/parametres');

  // Un modérateur n'a pas l'onglet Utilisateurs.
  await expect(page.getByRole('link', { name: 'Mon profil' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Utilisateurs' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Mon identité' })).toBeVisible();

  // Changer son nom : la navigation l'affiche aussitôt.
  await page.getByLabel('Nom affiché').fill('Nom changé');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText(/profil à jour/i)).toBeVisible();
  await expect(page.getByRole('navigation', { name: /back-office/i })).toContainText('Nom changé');

  // Sa photo : le fichier doit être réellement servi ensuite.
  await page
    .getByLabel(/choisir une photo|remplacer la photo/i)
    .setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from(PNG, 'base64') });
  await page.getByRole('button', { name: 'Envoyer' }).click();
  await expect(page.getByText('Photo à jour.')).toBeVisible();

  const photo = page.getByRole('img', { name: /^Photo de / }).first();
  const source = await photo.getAttribute('src');
  expect(source).toMatch(/^\/dev-media\/avatars\//);
  expect((await page.request.get(source!)).ok()).toBeTruthy();

  // Un fichier qui n'est pas une image est refusé, même nommé « .png ».
  await page
    .getByLabel(/remplacer la photo/i)
    .setInputFiles({ name: 'faux.png', mimeType: 'image/png', buffer: Buffer.from('<?php echo 1;') });
  await page.getByRole('button', { name: 'Envoyer' }).click();
  await expect(page.getByRole('alert')).toContainText(/format non reconnu/i);

  await page.getByRole('button', { name: /retirer ma photo/i }).click();
  await expect(page.getByText('Photo retirée.')).toBeVisible();

  // Changer son mot de passe, depuis l'onglet Sécurité : l'ancien ne vaut plus rien.
  await page.goto('/admin/parametres?onglet=securite');
  await page.getByLabel('Mot de passe actuel').fill(MOT_DE_PASSE);
  await page.getByLabel('Nouveau', { exact: true }).fill(NOUVEAU_MOT_DE_PASSE);
  await page.getByLabel('Nouveau, à nouveau').fill(NOUVEAU_MOT_DE_PASSE);
  await page.getByRole('button', { name: /changer le mot de passe/i }).click();
  await expect(page.getByText(/mot de passe changé/i)).toBeVisible();

  // La déconnexion est une action, pas une adresse : on clique le bouton.
  await page.getByRole('button', { name: 'Déconnexion' }).click();
  await expect(page).toHaveURL(/\/admin\/connexion/);

  await page.getByLabel('Adresse e-mail').fill(ESSAI_RENOMME);
  await page.getByLabel('Mot de passe').fill(MOT_DE_PASSE);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page).toHaveURL(/\/admin\/connexion/);

  await page.getByLabel('Adresse e-mail').fill(ESSAI_RENOMME);
  await page.getByLabel('Mot de passe').fill(NOUVEAU_MOT_DE_PASSE);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page).toHaveURL(/\/admin(\?|$)/);
});

test('le second facteur s’active avec un vrai code, et se retire avec le mot de passe', async ({
  page,
}) => {
  await page.goto('/admin/connexion');
  await page.getByLabel('Adresse e-mail').fill(ESSAI_RENOMME);
  await page.getByLabel('Mot de passe').fill(NOUVEAU_MOT_DE_PASSE);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.goto('/admin/parametres?onglet=securite');

  // Un modérateur est un rôle sensible : l'écran le signale.
  await expect(page.getByText(/à activer avant la mise en ligne/i)).toBeVisible();
  await page.getByRole('button', { name: /préparer une clé/i }).click();
  await expect(page.getByLabel(/code à six chiffres/i)).toBeVisible();

  // Un code faux ne change rien.
  await page.getByLabel(/code à six chiffres/i).fill('000000');
  await page.getByRole('button', { name: /activer le second facteur/i }).click();
  await expect(page.getByRole('alert')).toContainText(/code refusé/i);

  const secret = await secretDeuxFacteurs(ESSAI_RENOMME);
  expect(secret).toBeTruthy();
  await page.getByLabel(/code à six chiffres/i).fill(codePour(secret!));
  await page.getByRole('button', { name: /activer le second facteur/i }).click();
  await expect(page.getByText(/second facteur actif/i)).toBeVisible();

  // Le retirer demande le mot de passe, pas seulement la session.
  await page.getByLabel(/pour désactiver/i).fill('mauvais');
  await page.getByRole('button', { name: /désactiver le second facteur/i }).click();
  await expect(page.getByRole('alert')).toContainText(/reste actif/i);

  await page.getByLabel(/pour désactiver/i).fill(NOUVEAU_MOT_DE_PASSE);
  await page.getByRole('button', { name: /désactiver le second facteur/i }).click();
  await expect(page.getByText(/second facteur désactivé/i)).toBeVisible();
});

test('supprimer un compte exige le mot SUPPRIMER, et le journal garde son identité', async ({
  page,
}) => {
  await connecterAdmin(page);
  await page.goto('/admin/parametres?onglet=utilisateurs');
  await ligneDEssai(page, ESSAI_RENOMME).getByRole('link', { name: 'Supprimer' }).click();

  // Le compte a changé de nom entre-temps, depuis Mon profil : on le reconnaît
  // à son adresse, qui est son identifiant de connexion.
  const panneau = page.getByRole('region', { name: /^Supprimer / });
  await expect(panneau).toContainText(ESSAI_RENOMME);
  // L'écran annonce ce que la suppression laissera derrière elle.
  await expect(panneau).toContainText(/journal d’audit/i);

  // Sans le mot, rien ne bouge.
  await page.getByRole('button', { name: /supprimer définitivement/i }).click();
  await expect(page.getByRole('alert')).toContainText(/le mot SUPPRIMER/);
  await expect(ligneDEssai(page, ESSAI_RENOMME)).toBeVisible();

  await page.getByRole('textbox', { name: /saisissez supprimer/i }).fill('SUPPRIMER');
  await page.getByRole('button', { name: /supprimer définitivement/i }).click();

  await expect(page.getByText(/supprimé. Le journal d’audit garde son nom/i)).toBeVisible();
  await expect(ligneDEssai(page, ESSAI_RENOMME)).toHaveCount(0);
});

test('les trois onglets tiennent dans 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await connecterAdmin(page);

  for (const onglet of ['utilisateurs', 'profil', 'securite']) {
    await page.goto(`/admin/parametres?onglet=${onglet}`);
    const { defilement, visible } = await page.evaluate(() => ({
      defilement: document.documentElement.scrollWidth,
      visible: document.documentElement.clientWidth,
    }));
    expect(defilement, `débordement horizontal sur l’onglet ${onglet}`).toBeLessThanOrEqual(
      visible,
    );
  }
});

test('l’onglet Sécurité rejoue la chaîne du journal d’audit', async ({ page }) => {
  await connecterAdmin(page);
  await page.goto('/admin/parametres?onglet=securite');

  await expect(page.getByRole('heading', { name: 'Journal d’audit' })).toBeVisible();
  await page.getByRole('button', { name: /vérifier la chaîne/i }).click();
  await expect(page.getByText(/chaîne intacte/i)).toBeVisible();
});
