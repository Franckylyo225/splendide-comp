import { expect, test } from '@playwright/test';
import {
  fermerBase,
  fermerVotes,
  ipUnique,
  messageDeLAdresse,
  ouvrirVotes,
  attendreTexte,
} from './aide-vote';
import {
  annulerProclamation,
  connecterAdmin,
  editionEstPubliee,
  noterToutLeMonde,
  reglerChoixManuels,
  reinitialiserNotes,
  supprimerEditionDEssai,
  supprimerPrixDEssai,
  unPrixProclame,
} from './aide-admin';

/** Les prix, la proclamation et l'assistant de création.
 *
 *  Deux exigences gouvernent ces parcours : un prix désigne toujours une
 *  lauréate déterminable, et la proclamation est **définitive** — donc
 *  protégée par trois conditions bloquantes et un mot à écrire.
 *
 *  Ils écrivent en base et proclament l'édition 2026 : ils remettent tout en
 *  place à la fin, parce que tous les autres fichiers la supposent en pleine
 *  finale. */

test.describe.configure({ mode: 'serial' });

const PRIX_ESSAI = 'Prix d’essai du parcours';
const PRIX_RENOMME = 'Prix d’essai renommé';
const ANNEE_ASSISTANT = 2031;
const RESULTATS = '/admin/competition/2026/resultats';

test.beforeEach(async ({ page }) => {
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': ipUnique() });
});

test.beforeAll(async () => {
  await supprimerPrixDEssai(PRIX_ESSAI);
  await supprimerPrixDEssai(PRIX_RENOMME);
  await supprimerEditionDEssai(ANNEE_ASSISTANT);
});

test.afterAll(async () => {
  await supprimerPrixDEssai(PRIX_ESSAI);
  await supprimerPrixDEssai(PRIX_RENOMME);
  await supprimerEditionDEssai(ANNEE_ASSISTANT);
  await annulerProclamation();
  await reglerChoixManuels(2026, false);
  await reinitialiserNotes();
  await ouvrirVotes();
  await attendreTexte('/', 'Quelle vendeuse');
  await fermerBase();
});

test('ajouter un prix, le modifier, puis le supprimer', async ({ page }) => {
  await connecterAdmin(page);
  await page.goto(RESULTATS);

  await page.getByRole('link', { name: /ajouter un prix/i }).click();
  const fiche = page.getByRole('region', { name: 'Ajouter un prix' });
  await fiche.getByLabel('Nom du prix').fill(PRIX_ESSAI);
  await fiche.getByLabel(/montant/i).fill('250000');
  await fiche.getByLabel(/mode d’attribution/i).selectOption('vote_public_seul');
  await fiche.getByRole('button', { name: 'Enregistrer' }).click();

  await expect(page.getByRole('status')).toContainText(PRIX_ESSAI);
  const carte = page
    .getByRole('region', { name: 'Prix de la compétition' })
    .getByRole('listitem')
    .filter({ hasText: PRIX_ESSAI });
  await expect(carte).toContainText('250 000 FCFA');
  await expect(carte).toContainText('Plus de votes du public');
  // Un prix du public désigne tout de suite quelqu'un : les voix suffisent.
  await expect(carte.getByText('À déterminer')).toHaveCount(0);

  // Modifier.
  await carte.getByRole('link', { name: 'Modifier' }).click();
  const edition = page.getByRole('region', { name: new RegExp(`Modifier ${PRIX_ESSAI}`) });
  await edition.getByLabel('Nom du prix').fill(PRIX_RENOMME);
  await edition.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByRole('status')).toContainText(PRIX_RENOMME);

  // Supprimer.
  await page
    .getByRole('region', { name: 'Prix de la compétition' })
    .getByRole('listitem')
    .filter({ hasText: PRIX_RENOMME })
    .getByRole('link', { name: 'Supprimer' })
    .click();
  await page
    .getByRole('region', { name: new RegExp(`Supprimer ${PRIX_RENOMME}`) })
    .getByRole('button', { name: 'Supprimer' })
    .click();
  await expect(page.getByRole('status')).toContainText('supprimé');
  await expect(
    page
      .getByRole('region', { name: 'Prix de la compétition' })
      .getByRole('listitem')
      .filter({ hasText: PRIX_RENOMME }),
  ).toHaveCount(0);
});

test('« 1re de la catégorie » sans catégorie est refusé, à côté du champ', async ({ page }) => {
  await connecterAdmin(page);
  await page.goto(`${RESULTATS}?prix=nouveau`);

  const fiche = page.getByRole('region', { name: 'Ajouter un prix' });
  await fiche.getByLabel('Nom du prix').fill(PRIX_ESSAI);
  await fiche.getByLabel(/mode d’attribution/i).selectOption('score_global');
  await fiche.getByLabel('Catégorie').selectOption('');
  await fiche.getByRole('button', { name: 'Enregistrer' }).click();

  await expect(page.getByRole('alert')).toContainText(/demande une catégorie/i);
  // La fiche reste ouverte : la correction se fait là où la saisie a eu lieu.
  await expect(page.getByRole('region', { name: 'Ajouter un prix' })).toBeVisible();
});

test('un prix à choix manuel ne désigne personne tant que rien n’est choisi', async ({ page }) => {
  await reglerChoixManuels(2026, false);
  await connecterAdmin(page);
  await page.goto(RESULTATS);

  const liste = page.getByRole('region', { name: 'Prix de la compétition' });
  const manuel = liste.getByRole('listitem').filter({ hasText: 'Prix spécial du mérite' });
  await expect(manuel).toContainText('Choix manuel');
  await expect(manuel.getByText('À déterminer')).toBeVisible();

  // On désigne une lauréate, et elle apparaît.
  await manuel.getByRole('link', { name: 'Modifier' }).click();
  const fiche = page.getByRole('region', { name: /Modifier Prix spécial du mérite/ });
  await fiche.getByLabel(/lauréate/i).selectOption({ index: 1 });
  await fiche.getByRole('button', { name: 'Enregistrer' }).click();

  const apres = page
    .getByRole('region', { name: 'Prix de la compétition' })
    .getByRole('listitem')
    .filter({ hasText: 'Prix spécial du mérite' });
  await expect(apres.getByText('À déterminer')).toHaveCount(0);
  await expect(apres).toContainText('/20');
});

test('proclamer est bloqué tant que les trois conditions ne sont pas remplies', async ({ page }) => {
  // Votes ouverts, notes incomplètes, prix manuels sans lauréate : les trois
  // conditions sont fausses.
  await ouvrirVotes();
  await reinitialiserNotes();
  await reglerChoixManuels(2026, false);

  await connecterAdmin(page);
  await page.goto(RESULTATS);

  const bloc = page.getByRole('heading', { level: 3, name: 'Proclamer les résultats' });
  await expect(bloc).toBeVisible();
  await expect(page.getByLabel(/saisissez PUBLIER/i)).toBeDisabled();
  await expect(page.getByRole('button', { name: /publier les résultats/i })).toBeDisabled();
  await expect(page.getByText(/Les votes sont fermés — à faire/)).toBeVisible();

  // Un envoi forgé, qui contourne l'écran, est refusé lui aussi.
  const forge = await page.request.post('/admin/actions/resultats/2026/publier', {
    form: { confirmation: 'PUBLIER' },
  });
  expect(messageDeLAdresse(forge.url())).toMatch(/Avant de proclamer/);
});

test('proclamer sans écrire PUBLIER ne change rien', async ({ page }) => {
  await fermerVotes();
  await noterToutLeMonde(2026, true);
  await reglerChoixManuels(2026, true);

  await connecterAdmin(page);
  await page.goto(RESULTATS);

  // Les trois conditions sont vertes.
  await expect(page.getByRole('button', { name: /publier les résultats/i })).toBeEnabled();

  await page.getByLabel(/saisissez PUBLIER/i).fill('publier les resultats');
  await page.getByRole('button', { name: /publier les résultats/i }).click();
  await expect(page.getByRole('alert')).toContainText(/Saisissez PUBLIER/);
});

test('proclamer avec le mot exact fige les scores, et c’est définitif', async ({ page }) => {
  await connecterAdmin(page);
  await page.goto(RESULTATS);

  await page.getByLabel(/saisissez PUBLIER/i).fill('PUBLIER');
  await page.getByRole('button', { name: /publier les résultats/i }).click();

  await expect(page.getByRole('status')).toContainText(/Résultats proclamés/);
  await expect(page.getByText(/Proclamés le/)).toBeVisible();

  // Plus rien ne se modifie : ni les notes, ni les parts, ni les prix.
  await expect(page.getByRole('button', { name: /enregistrer les notes/i })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /enregistrer les parts/i })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /ajouter un prix/i })).toHaveCount(0);

  // Et une seconde proclamation est refusée.
  const encore = await page.request.post('/admin/actions/resultats/2026/publier', {
    form: { confirmation: 'PUBLIER' },
  });
  expect(messageDeLAdresse(encore.url())).toMatch(/déjà proclamés/);

  // Le statut déduit a basculé : l'accueil le dit.
  await page.goto('/admin');
  await expect(
    page.getByRole('listitem').filter({ hasText: 'Édition 2026' }).getByText('Résultats publiés'),
  ).toBeVisible();
});

test('un prix proclamé ne se supprime plus', async ({ page }) => {
  const prixId = await unPrixProclame();
  expect(prixId, 'un prix proclamé est attendu ici').not.toBeNull();

  await connecterAdmin(page);

  // L'écran ne propose plus le lien — vérifié au parcours précédent. La route,
  // elle, doit refuser aussi : supprimer ce prix effacerait un palmarès
  // proclamé, parce que `resultats.prix_id` est en cascade.
  const refus = await page.request.post(`/admin/actions/prix/${prixId}/supprimer`);
  expect(messageDeLAdresse(refus.url())).toMatch(/déjà été proclamé/);
});

test('l’assistant crée une compétition en trois étapes', async ({ page }) => {
  await connecterAdmin(page);
  await page.goto('/admin');
  await page.getByRole('link', { name: /nouvelle compétition/i }).first().click();

  // Étape 1 : les infos.
  await expect(page.getByRole('navigation', { name: 'Étapes de la création' })).toBeVisible();
  await page.getByLabel('Année').fill(String(ANNEE_ASSISTANT));
  await page.getByLabel('Nom de la compétition').fill(`Édition ${ANNEE_ASSISTANT}`);
  await page.getByLabel('Part du public (%)').fill('60');
  await page.getByLabel('Part du jury (%)').fill('30');
  await page.getByRole('button', { name: /enregistrer et continuer/i }).click();

  // Les deux parts doivent faire 100 %.
  await expect(page.getByRole('alert')).toContainText(/90 % ensemble/);

  // Et la saisie est revenue avec le refus : on ne retape pas tout.
  await expect(page.getByLabel('Année')).toHaveValue(String(ANNEE_ASSISTANT));
  await expect(page.getByLabel('Part du public (%)')).toHaveValue('60');

  await page.getByLabel('Part du jury (%)').fill('40');
  await page.getByRole('button', { name: /enregistrer et continuer/i }).click();

  // Étape 2 : les finalistes. La compétition est déjà enregistrée.
  await expect(page).toHaveURL(new RegExp(`/admin/competition/${ANNEE_ASSISTANT}/finalistes`));
  await expect(page.getByText(/Tout est déjà enregistré/)).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: `Édition ${ANNEE_ASSISTANT}` })).toBeVisible();
  await expect(page.getByText('Brouillon')).toBeVisible();

  // Les catégories de l'édition précédente ont été reprises.
  await page.getByRole('link', { name: /ajouter une finaliste/i }).click();
  const options = await page.getByLabel('Catégorie').locator('option').allTextContents();
  expect(options.length, 'les catégories reprises').toBeGreaterThan(1);

  // Étape 3 : vérifier.
  await page.goto(`/admin/competition/${ANNEE_ASSISTANT}/verifier`);
  await expect(page.getByRole('heading', { level: 2, name: 'Vérifier' })).toBeVisible();
  await expect(page.getByText(/Aucune finaliste publiée/).first()).toBeVisible();
  await expect(page.getByText('60 % public · 40 % jury')).toBeVisible();

  // Une même année ne se crée pas deux fois.
  await page.goto('/admin/competition/nouvelle');
  await page.getByLabel('Année').fill(String(ANNEE_ASSISTANT));
  await page.getByRole('button', { name: /enregistrer et continuer/i }).click();
  await expect(page.getByRole('alert')).toContainText(/existe déjà/);
});

test('mettre en ligne, puis retirer du site avec le mot RETIRER', async ({ page }) => {
  await connecterAdmin(page);
  expect(await editionEstPubliee(ANNEE_ASSISTANT)).toBe(false);

  await page.goto(`/admin/competition/${ANNEE_ASSISTANT}/finalistes`);
  await page.getByRole('button', { name: /mettre en ligne/i }).click();
  await expect(page.getByRole('status')).toContainText(/en ligne/i);
  expect(await editionEstPubliee(ANNEE_ASSISTANT)).toBe(true);

  // Retirer : le mot est exigé. La casse ne compte pas — même convention que
  // `SUPPRIMER` ailleurs dans le back-office — mais le mot, oui.
  const retrait = page.getByRole('region', { name: 'Retirer du site' });
  await retrait.getByLabel(/saisissez RETIRER/i).fill('oui');
  await retrait.getByRole('button', { name: /retirer du site/i }).click();
  await expect(page.getByRole('alert')).toContainText(/Saisissez RETIRER/);
  expect(await editionEstPubliee(ANNEE_ASSISTANT)).toBe(true);

  const retrait2 = page.getByRole('region', { name: 'Retirer du site' });
  await retrait2.getByLabel(/saisissez RETIRER/i).fill('RETIRER');
  await retrait2.getByRole('button', { name: /retirer du site/i }).click();
  await expect(page.getByRole('status')).toContainText(/retirée du site/);
  expect(await editionEstPubliee(ANNEE_ASSISTANT)).toBe(false);
});

test('les écrans de l’étape E tiennent dans 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await connecterAdmin(page);

  for (const ecran of [
    '/admin/competition/nouvelle',
    `${RESULTATS}?prix=nouveau`,
    `/admin/competition/${ANNEE_ASSISTANT}/verifier`,
  ]) {
    await page.goto(ecran);
    const { defilement, visible } = await page.evaluate(() => ({
      defilement: document.documentElement.scrollWidth,
      visible: document.documentElement.clientWidth,
    }));
    expect(defilement, `débordement horizontal sur ${ecran}`).toBeLessThanOrEqual(visible);
  }
});
