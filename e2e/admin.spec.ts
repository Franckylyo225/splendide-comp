import { expect, test } from '@playwright/test';
import {
  effacerVotesDEssai,
  fermerBase,
  ipUnique,
  messageDeLAdresse,
  partsEnBase,
  premiereFinaliste,
  ouvrirVotes,
  attendreVote,
} from './aide-vote';
import {
  COMPTES,
  connecterAdmin,
  codePour,
  etatDuVote,
  lireDeuxFacteurs,
  MOT_DE_PASSE,
  reglerDeuxFacteurs,
  reinitialiserNotes,
  revaliderVote,
  secretDeuxFacteurs,
  supprimerFinalisteDEssai,
  unVoteValide,
  votesOuvertsEnBase,
} from './aide-admin';

/** Le back-office simplifié.
 *
 *  Trois exigences gouvernent ces parcours : rien de sensible sans
 *  authentification, un écran par tâche avec **un** bouton principal, et
 *  aucune action irréversible sans confirmation. */

test.describe.configure({ mode: 'serial' });

/** La connexion est limitée à dix tentatives par quart d'heure et par
 *  connexion : sans adresse propre à chaque test, la suite finirait par se
 *  bloquer elle-même au bout de quelques exécutions. */
test.beforeEach(async ({ page }) => {
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': ipUnique() });
});

const SLUG_ESSAI = 'essai-parcours';

/** Lue en base, pas écrite en dur : voir `premiereFinaliste()`. */
let fiche: { slug: string; nom: string };

test.beforeAll(async () => {
  // Le parcours des finalistes crée une candidate : on part d'une base propre,
  // sinon sa deuxième exécution bute sur un slug déjà pris.
  await supprimerFinalisteDEssai(SLUG_ESSAI);
  fiche = await premiereFinaliste();
});

test.afterAll(async () => {
  await supprimerFinalisteDEssai(SLUG_ESSAI);
  await ouvrirVotes();
  await reinitialiserNotes();
  await effacerVotesDEssai();
  await fermerBase();
});

test('sans session, tout le back-office renvoie à la connexion', async ({ page }) => {
  await page.context().clearCookies();
  for (const chemin of [
    '/admin',
    '/admin/competition/2026/finalistes',
    '/admin/competition/2026/votes',
    '/admin/competition/2026/resultats',
    '/admin/partenaires',
    '/admin/parametres',
  ]) {
    await page.goto(chemin);
    await expect(page, chemin).toHaveURL(/\/admin\/connexion/);
  }
});

test('un mot de passe faux ne dit pas si le compte existe', async ({ page }) => {
  await page.goto('/admin/connexion');
  await page.getByLabel('Adresse e-mail').fill('personne@nulle-part.ci');
  await page.getByLabel('Mot de passe').fill('faux');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  const message = await page.getByRole('alert').textContent();

  await page.goto('/admin/connexion');
  await page.getByLabel('Adresse e-mail').fill(COMPTES.superAdmin);
  await page.getByLabel('Mot de passe').fill('faux');
  await page.getByRole('button', { name: 'Se connecter' }).click();

  // Le même message dans les deux cas : sinon la page sert à énumérer les comptes.
  await expect(page.getByRole('alert')).toHaveText(message ?? '');
});

test('quand le second facteur est actif, le mot de passe seul ne suffit pas', async ({ page }) => {
  const avant = await lireDeuxFacteurs(COMPTES.superAdmin);
  await reglerDeuxFacteurs(COMPTES.superAdmin, true);
  try {
    await page.goto('/admin/connexion');
    await page.getByLabel('Adresse e-mail').fill(COMPTES.superAdmin);
    await page.getByLabel('Mot de passe').fill(MOT_DE_PASSE);
    await page.getByRole('button', { name: 'Se connecter' }).click();

    await expect(page.getByLabel(/code à six chiffres/i)).toBeVisible();

    // Un code faux est refusé.
    await page.getByLabel(/code à six chiffres/i).fill('000000');
    await page.getByRole('button', { name: 'Valider' }).click();
    await expect(page.getByRole('alert')).toBeVisible();

    // Le vrai code ouvre.
    const secret = await secretDeuxFacteurs(COMPTES.superAdmin);
    await page.getByLabel(/code à six chiffres/i).fill(codePour(secret!));
    await page.getByRole('button', { name: 'Valider' }).click();
    await expect(page).toHaveURL(/\/admin(\?|$)/);
  } finally {
    await reglerDeuxFacteurs(COMPTES.superAdmin, avant);
  }
});

test('l’accueil montre une carte par compétition, avec son statut', async ({ page }) => {
  await connecterAdmin(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Compétitions' })).toBeVisible();

  // Les trois éditions du jeu de données.
  for (const libelle of ['Édition 2025', 'Édition 2026', 'Édition 2027']) {
    await expect(page.getByRole('heading', { level: 2, name: libelle })).toBeVisible();
  }

  // 2026 est en pleine finale : son unique bouton mène aux votes.
  const carte2026 = page.getByRole('listitem').filter({ hasText: 'Édition 2026' });
  await expect(carte2026.getByText('Votes ouverts')).toBeVisible();
  await expect(carte2026.getByRole('link', { name: 'Voir les votes' })).toBeVisible();

  // 2025 est proclamée, 2027 est un brouillon.
  await expect(
    page.getByRole('listitem').filter({ hasText: 'Édition 2025' }).getByText('Résultats publiés'),
  ).toBeVisible();
  await expect(
    page.getByRole('listitem').filter({ hasText: 'Édition 2027' }).getByText('Brouillon'),
  ).toBeVisible();

  // Et le bouton principal.
  await expect(page.getByRole('link', { name: /nouvelle compétition/i }).first()).toBeVisible();
});

test('les trois onglets sont de vraies adresses, partageables et rechargeables', async ({
  page,
}) => {
  await connecterAdmin(page);

  for (const [onglet, titre] of [
    ['finalistes', 'Finalistes'],
    ['votes', 'Votes'],
    ['resultats', 'Résultats'],
  ] as const) {
    // Chargée directement, sans passer par un clic : c'est tout l'intérêt.
    await page.goto(`/admin/competition/2026/${onglet}`);
    await expect(page.getByRole('heading', { level: 2, name: titre })).toBeVisible();
    await expect(
      page.getByRole('navigation', { name: 'Sections de la compétition' }).getByRole('link', {
        name: titre,
      }),
    ).toHaveAttribute('aria-current', 'page');
  }
});

test('l’adresse sans onglet mène à celui que le statut désigne', async ({ page }) => {
  await connecterAdmin(page);
  await page.goto('/admin/competition/2026');
  await expect(page).toHaveURL(/\/admin\/competition\/2026\/votes$/);
});

test('l’onglet Votes classe par catégorie et montre la courbe par jour', async ({ page }) => {
  await connecterAdmin(page);
  await page.goto('/admin/competition/2026/votes');

  await expect(page.getByRole('heading', { level: 3, name: /Votes par jour/ })).toBeVisible();
  await expect(page.getByRole('heading', { level: 3, name: /Autodidacte/ })).toBeVisible();
  await expect(page.getByRole('heading', { level: 3, name: /Diplômée/ })).toBeVisible();

  // Le rang 1 de la première catégorie existe, et les parts sont en pourcentage.
  const premiere = page.getByRole('table').first();
  await expect(premiere.getByRole('row').nth(1)).toContainText('%');
});

test('fermer puis rouvrir les votes bascule le site public', async ({ page }) => {
  await connecterAdmin(page);
  await page.goto('/admin/competition/2026/votes');

  await page.getByRole('button', { name: /fermer les votes maintenant/i }).click();
  await expect(page.getByRole('button', { name: /ouvrir les votes maintenant/i })).toBeVisible();
  expect(await votesOuvertsEnBase()).toBe(false);

  // Le site public suit, sans attendre.
  await attendreVote(fiche.slug, false);
  await page.goto(`/vote/${fiche.slug}`);
  await expect(page.getByRole('button', { name: /^voter pour/i })).toHaveCount(0);

  // Et on rouvre.
  await page.goto('/admin/competition/2026/votes');
  await page.getByRole('button', { name: /ouvrir les votes maintenant/i }).click();
  await expect(page.getByRole('button', { name: /fermer les votes maintenant/i })).toBeVisible();
  expect(await votesOuvertsEnBase()).toBe(true);

  await attendreVote(fiche.slug, true);
});

test('ajouter, modifier puis retirer une finaliste', async ({ page }) => {
  await connecterAdmin(page);
  await page.goto('/admin/competition/2026/finalistes');

  // Ajouter.
  await page.getByRole('link', { name: /ajouter une finaliste/i }).click();
  const fiche = page.getByRole('region', { name: 'Ajouter une finaliste' });
  await fiche.getByLabel('Prénom').fill('Essai');
  await fiche.getByLabel('Nom', { exact: true }).fill('Parcours');
  await fiche.getByLabel('Catégorie').selectOption({ index: 1 });
  await fiche.getByLabel(/lien de la vidéo/i).fill('https://www.youtube.com/watch?v=abc123');
  await fiche.getByLabel(/présentation courte/i).fill('Présentation d’essai.');
  await fiche.getByRole('button', { name: 'Enregistrer' }).click();

  await expect(page.getByRole('status')).toContainText('Finaliste ajoutée');
  const carte = page.getByRole('listitem').filter({ hasText: 'Essai Parcours' });
  await expect(carte).toBeVisible();

  // Un lien vidéo hors des trois plateformes est refusé, à côté du champ.
  await carte.getByRole('link', { name: 'Modifier' }).click();
  const edition = page.getByRole('region', { name: /Modifier Essai Parcours/ });
  await edition.getByLabel(/lien de la vidéo/i).fill('https://exemple.ci/video');
  await edition.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByRole('alert')).toContainText(/YouTube, Facebook ou TikTok/);

  // Modifier pour de bon.
  const edition2 = page.getByRole('region', { name: /Modifier Essai Parcours/ });
  await edition2.getByLabel(/lien de la vidéo/i).fill('https://vm.tiktok.com/abc');
  await edition2.getByLabel('Prénom').fill('Essai2');
  await edition2.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByRole('status')).toContainText('Modifications enregistrées');
  await expect(page.getByRole('listitem').filter({ hasText: 'Essai2 Parcours' })).toBeVisible();

  // Retirer : une confirmation, et les voix ne sont pas effacées.
  await page
    .getByRole('listitem')
    .filter({ hasText: 'Essai2 Parcours' })
    .getByRole('link', { name: 'Retirer' })
    .click();
  const confirmation = page.getByRole('region', { name: /Retirer Essai2 Parcours/ });
  await expect(confirmation).toContainText(/restent en base/);
  await confirmation.getByRole('button', { name: 'Retirer' }).click();
  await expect(page.getByRole('status')).toContainText('Finaliste retirée');
  await expect(
    page.getByRole('listitem').filter({ hasText: 'Essai2 Parcours' }).getByText('Non publiée'),
  ).toBeVisible();
});

test('les deux parts du classement doivent faire 100 %', async ({ page }) => {
  const avant = await partsEnBase();
  await connecterAdmin(page);
  await page.goto('/admin/competition/2026/resultats');

  await page.getByLabel('Part du public').fill('40');
  await page.getByLabel('Part du jury').fill('50');
  await page.getByRole('button', { name: /enregistrer les parts/i }).click();
  await expect(page.getByRole('alert')).toContainText('90 % ensemble');

  // Et on remet les parts comme on les a trouvées : le site public les
  // publie, et un autre parcours vérifie qu'il publie les bonnes.
  await page.getByLabel('Part du public').fill(String(avant.public));
  await page.getByLabel('Part du jury').fill(String(avant.jury));
  await page.getByRole('button', { name: /enregistrer les parts/i }).click();
  await expect(page.getByRole('status')).toContainText(`Part du public : ${avant.public} %`);
});

test('la note du jury se saisit, et le classement suit aussitôt', async ({ page }) => {
  await connecterAdmin(page);
  await page.goto('/admin/competition/2026/resultats');

  // Le champ porte lui-même l'échelle : le navigateur refuse 25 avant tout
  // envoi. C'est la première barrière, celle que la personne voit.
  const champ = page.getByRole('spinbutton', { name: fiche.nom });
  await expect(champ).toHaveAttribute('max', '20');
  await expect(champ).toHaveAttribute('min', '0');

  // Une note valide est enregistrée et revient dans le champ.
  await champ.fill('19.5');
  await page.getByRole('button', { name: /enregistrer les notes/i }).click();
  await expect(page.getByRole('status')).toContainText(/note.* enregistrée/);
  await expect(page.getByRole('spinbutton', { name: fiche.nom })).toHaveValue('19.5');

  // La seconde barrière est côté serveur : un envoi forgé, qui contourne le
  // navigateur, doit être refusé lui aussi. Sans cela la validation ne tiendrait
  // qu'à la bonne volonté du client.
  const champs = await page.locator('input[name^="note-"]').evaluateAll((entrees) =>
    Object.fromEntries(entrees.map((e) => [(e as HTMLInputElement).name, '25'])),
  );
  const forge = await page.request.post('/admin/actions/resultats/2026/notes', { form: champs });
  expect(forge.url()).toMatch(/e=/);
  expect(messageDeLAdresse(forge.url())).toContain('entre 0 et 20');

  // Et la note valide est restée : rien n'a été écrit.
  await page.goto('/admin/competition/2026/resultats');
  await expect(page.getByRole('spinbutton', { name: fiche.nom })).toHaveValue('19.5');
});

test('invalider une voix la conserve, marquée et motivée', async ({ page }) => {
  const vote = await unVoteValide();
  await connecterAdmin(page);

  // L'examen des voix d'une finaliste est une adresse : elle se partage.
  await page.goto(`/admin/competition/2026/votes?examiner=${vote.participation_id}`);
  const panneau = page.getByRole('region', { name: 'Examiner les voix' });
  await expect(panneau).toBeVisible();

  // Le motif est obligatoire : sans lui, rien ne part.
  await panneau.locator(`#vote-${vote.id}`).check();
  await expect(panneau.getByLabel('Motif')).toHaveAttribute('required', '');

  await panneau.getByLabel('Motif').selectOption({ index: 1 });
  await panneau.getByLabel(/précision/i).fill('essai de parcours');
  await panneau.getByRole('button', { name: /invalider les voix cochées/i }).click();

  await expect(page.getByRole('status')).toContainText(/voix invalidée/);

  const apres = await etatDuVote(vote.id);
  expect(apres.etat).toBe('invalide');
  expect(apres.motif_invalidation).toContain('essai de parcours');

  await revaliderVote(vote.id);
});

test('l’export des votes ne contient aucun numéro de téléphone', async ({ page }) => {
  await connecterAdmin(page);
  const reponse = await page.request.get('/admin/actions/export-votes');
  expect(reponse.ok()).toBe(true);

  const csv = await reponse.text();
  const entete = csv.split('\n')[0];
  expect(entete).not.toMatch(/numero_votant|telephone/);
  // Ni aucun numéro ivoirien dans le corps.
  expect(csv).not.toMatch(/\+?225\d{8}/);
});

test('l’accueil et les trois onglets tiennent dans 360 px', async ({ page }) => {
  // Règle du projet : un écran n'est fini qu'à 360 px. Les tableaux du
  // classement et de l'examen des voix défilent dans leur conteneur ; c'est la
  // page entière qui ne doit pas déborder.
  await page.setViewportSize({ width: 360, height: 780 });
  await connecterAdmin(page);

  const vote = await unVoteValide();
  const ecrans = [
    '/admin',
    '/admin/competition/2026/finalistes',
    '/admin/competition/2026/finalistes?modifier=nouvelle',
    '/admin/competition/2026/votes',
    `/admin/competition/2026/votes?examiner=${vote.participation_id}`,
    '/admin/competition/2026/resultats',
  ];

  for (const ecran of ecrans) {
    await page.goto(ecran);
    const { defilement, visible } = await page.evaluate(() => ({
      defilement: document.documentElement.scrollWidth,
      visible: document.documentElement.clientWidth,
    }));
    expect(defilement, `débordement horizontal sur ${ecran}`).toBeLessThanOrEqual(visible);
  }
});
