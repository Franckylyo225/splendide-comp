import { config as chargerEnv } from 'dotenv';
import { defineConfig, devices } from '@playwright/test';

chargerEnv({ path: '.env.local', quiet: true });

/** Les parcours sont recettés dans les deux contextes qui comptent :
 *  un Android d'entrée de gamme en 390 px (la majorité des votants) et un
 *  ordinateur (partenaires, jury, back-office). */
export default defineConfig({
  testDir: './e2e',
  // Plusieurs parcours écrivent dans la même base et changent la phase de
  // l'édition : les jouer en parallèle les ferait s'annuler l'un l'autre.
  // La suite est courte, la sérialisation coûte moins cher que la flakiness.
  fullyParallel: false,
  workers: 1,
  // Le serveur de recette est un `next dev` : il **compile** chaque route au
  // premier passage, et la suite en traverse une quarantaine à la file. Trente
  // secondes suffisaient quand un seul fichier tournait ; sur la suite entière,
  // le premier chargement d'un écran dépasse ce délai et fait échouer un test
  // qui, isolé, passe en une seconde. Ce n'est pas de la lenteur applicative :
  // en production les pages sont déjà construites.
  timeout: 60_000,
  // Et le budget d'une assertion. Cinq secondes — le défaut — suffisent sur un
  // site déjà construit ; ici une soumission de formulaire déclenche un POST,
  // une redirection et la **compilation** de l'écran d'arrivée. Sous charge, la
  // page arrive juste après l'expiration, et le test échoue en affirmant que
  // rien ne s'est passé alors que tout s'est passé une seconde trop tard.
  expect: { timeout: 15_000 },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    // Serveur dédié à la recette, sur son propre port : les parcours écrivent
    // en base et changent la phase de l'édition. Ils ne doivent jamais tomber
    // sur le serveur de développement que la personne a lancé de son côté.
    baseURL: process.env.PW_BASE_URL ?? 'http://127.0.0.1:3010',
    locale: 'fr-FR',
    timezoneId: 'Africa/Abidjan',
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 5'] } },
    {
      name: 'ordinateur',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
      // Le parcours de vote écrit en base et change la phase de l'édition :
      // il est recetté une seule fois, sur mobile.
      testIgnore: /(vote|phases|admin|edition|parametres|partenaires|resultats)\.spec\.ts/,
    },
  ],
  webServer: {
    // Cache court : un changement de phase doit être visible tout de suite,
    // sans attendre l'expiration des lectures mises en cache.
    // Et dans son propre dossier de compilation : `next dev` écrit dans
    // `.next`, et deux serveurs qui s'y partagent le cache webpack se
    // corrompent mutuellement — le `pnpm dev` de la personne tombe, ou les
    // parcours expirent sur une navigation interrompue. Même précaution que
    // `pnpm budget`.
    command: 'CACHE_TTL=1 NEXT_DIST_DIR=.next-e2e pnpm exec next dev -p 3010',
    url: 'http://127.0.0.1:3010',
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
