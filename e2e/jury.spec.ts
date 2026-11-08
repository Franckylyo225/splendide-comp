import { expect, test, type Page } from '@playwright/test';
import { fermerBase } from './aide-vote';
import {
  affecterCategories,
  connecterJure,
  notesDe,
  participationDe,
  viderNotes,
} from './aide-jury';

/** L'espace jury. La règle qui gouverne tout : un juré ne voit que les
 *  finalistes qui lui sont affectées, et que ses propres notes. */

test.describe.configure({ mode: 'serial' });

const CRITERES = [
  'Présentation du produit',
  'Argumentaire commercial',
  'Force de persuasion',
  'Créativité de la vidéo',
  'Appel à l’action',
  'Qualité de l’expression',
];

/** Le bouton radio est masqué visuellement : on clique la pastille, comme une
 *  personne le ferait, et on vérifie l'état sur le bouton lui-même. */
function pastille(page: Page, critere: string, valeur: number) {
  return page
    .getByRole('group', { name: `Note sur 10 pour « ${critere} »` })
    .locator('label')
    .filter({ hasText: new RegExp(`^${valeur}$`) });
}

function note(page: Page, critere: string, valeur: number) {
  return pastille(page, critere, valeur).locator('input');
}

const JURE = 'jure4@exemple.ci';
const AUTRE = 'jure5@exemple.ci';

test.beforeAll(async () => {
  await viderNotes(JURE);
  await viderNotes(AUTRE);
  await affecterCategories(JURE, ['autodidacte', 'diplomee']);
});

test.afterAll(async () => {
  await viderNotes(JURE);
  await affecterCategories(JURE, ['autodidacte', 'diplomee']);
  await fermerBase();
});

test('sans session, l’espace jury renvoie à la connexion', async ({ page }) => {
  await page.context().clearCookies();
  await page.goto('/jury/liste');
  await expect(page).toHaveURL(/\/jury$/);
  await expect(page.getByRole('heading', { name: /espace jury/i })).toBeVisible();
});

test('le lien de connexion fonctionne une seule fois', async ({ page }) => {
  const recherche = await connecterJure(page, JURE);
  await expect(page).toHaveURL(/\/jury\/liste/);
  await expect(page.getByRole('heading', { name: 'Finalistes à noter' })).toBeVisible();

  // Rejouer le même lien ne doit plus rien ouvrir.
  await page.context().clearCookies();
  await page.goto(`/jury/acces${recherche}`);
  await expect(page).toHaveURL(/\/jury\?e=lien_invalide/);
});

test('une adresse inconnue ne révèle rien', async ({ page }) => {
  await page.goto('/jury');
  await page.getByLabel('Adresse e-mail').fill('inconnue@exemple.ci');
  await page.getByRole('button', { name: /recevoir mon lien/i }).click();
  // Le message est le même que pour une adresse connue : pas d'énumération.
  await expect(page.getByText(/si cette adresse fait partie du jury/i)).toBeVisible();
});

test('cloisonnement : une finaliste non affectée est introuvable, même par URL forgée', async ({
  page,
}) => {
  await affecterCategories(JURE, ['autodidacte']);
  await connecterJure(page, JURE);

  const autodidacte = await participationDe('autodidacte');
  const diplomee = await participationDe('diplomee');

  // Celle de sa catégorie s'ouvre.
  await page.goto(`/jury/noter/${autodidacte.id}`);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(autodidacte.prenom);

  // L'autre n'existe pas pour lui.
  const reponse = await page.goto(`/jury/noter/${diplomee.id}`);
  expect(reponse?.status()).toBe(404);

  // Et elle n'apparaît pas non plus dans sa liste.
  await page.goto('/jury/liste');
  await expect(page.getByText('Diplômée')).toHaveCount(0);

  await affecterCategories(JURE, ['autodidacte', 'diplomee']);
});

test('noter : le brouillon est conservé d’une visite à l’autre', async ({ page }) => {
  await viderNotes(JURE);
  await connecterJure(page, JURE);
  const cible = await participationDe('autodidacte');

  await page.goto(`/jury/noter/${cible.id}`);
  await pastille(page, 'Présentation du produit', 7).click();
  await page.getByRole('button', { name: 'Enregistrer le brouillon' }).click();

  await expect(page).toHaveURL(new RegExp(`/jury/noter/${cible.id}`));
  await page.reload();
  // La note revient cochée.
  await expect(note(page, 'Présentation du produit', 7)).toBeChecked();

  await page.goto('/jury/liste');
  await expect(page.getByText('Brouillon').first()).toBeVisible();
});

test('on ne peut pas valider une grille incomplète', async ({ page }) => {
  await connecterJure(page, JURE);
  const cible = await participationDe('autodidacte');
  await page.goto(`/jury/noter/${cible.id}`);

  await expect(page.getByRole('button', { name: 'Valider définitivement' })).toBeDisabled();
  await expect(page.getByText(/renseignez les 6 critères/i)).toBeVisible();
});

test('valider : confirmation, puis les notes deviennent définitives', async ({ page }) => {
  await viderNotes(JURE);
  await connecterJure(page, JURE);
  const cible = await participationDe('autodidacte', 1);
  await page.goto(`/jury/noter/${cible.id}`);

  // Six critères renseignés.
  for (const critere of CRITERES) await pastille(page, critere, 8).click();

  const valider = page.getByRole('button', { name: 'Valider définitivement' });
  await expect(valider).toBeEnabled();
  await valider.click();

  // La confirmation est explicite avant l'irréversible.
  const dialogue = page.getByRole('alertdialog');
  await expect(dialogue).toContainText('définitives');
  await dialogue.getByRole('button', { name: 'Je valide' }).click();

  await expect(page).toHaveURL(/\/jury\/liste/);
  await expect(page.getByText('Validée').first()).toBeVisible();

  // Retour sur la fiche : tout est figé.
  await page.goto(`/jury/noter/${cible.id}`);
  await expect(page.getByText('Notes validées')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Enregistrer le brouillon' })).toHaveCount(0);

  const notes = await notesDe(JURE);
  expect(notes.filter((n) => n.etat === 'validee')).toHaveLength(6);
});

test('un juré ne voit jamais les notes d’un autre', async ({ page }) => {
  const cible = await participationDe('autodidacte', 2);

  // Le premier juré pose un 10 partout et enregistre.
  await viderNotes(JURE);
  await connecterJure(page, JURE);
  await page.goto(`/jury/noter/${cible.id}`);
  await pastille(page, 'Présentation du produit', 10).click();
  await page.getByRole('button', { name: 'Enregistrer le brouillon' }).click();
  await expect(page).toHaveURL(new RegExp(`/jury/noter/${cible.id}`));

  // Le second ouvre la même fiche : sa grille est vierge.
  await page.context().clearCookies();
  await viderNotes(AUTRE);
  await connecterJure(page, AUTRE);
  await page.goto(`/jury/noter/${cible.id}`);

  const aucune = page.getByRole('radio', { checked: true });
  await expect(aucune).toHaveCount(0);
  await expect(page.getByText(/0 \/ 6/)).toBeVisible();

  await viderNotes(AUTRE);
});

test('la notation fonctionne sans JavaScript, confirmation comprise', async ({ browser }) => {
  const contexte = await browser.newContext({ javaScriptEnabled: false });
  const page = await contexte.newPage();

  try {
    await viderNotes(JURE);
    await connecterJure(page, JURE);
    const cible = await participationDe('autodidacte', 3);
    await page.goto(`/jury/noter/${cible.id}`);

    for (const critere of CRITERES) await pastille(page, critere, 6).click();

    // Sans script, le bouton n'est pas désactivé : c'est le serveur qui arbitre,
    // et la confirmation se fait sur une page intermédiaire.
    await page.getByRole('button', { name: 'Valider définitivement' }).click();
    await expect(page).toHaveURL(/confirmer=1/);
    await expect(page.getByRole('heading', { name: /valider définitivement/i })).toBeVisible();

    await page.getByRole('button', { name: 'Je valide' }).click();
    await expect(page).toHaveURL(/\/jury\/liste/);

    const notes = await notesDe(JURE);
    expect(notes.filter((n) => n.etat === 'validee')).toHaveLength(6);
  } finally {
    await contexte.close();
  }
});
