import { config as chargerEnv } from 'dotenv';
import { defineConfig, devices } from '@playwright/test';

chargerEnv({ path: '.env.local', quiet: true });

/** Les parcours sont recettés dans les deux contextes qui comptent :
 *  un Android d'entrée de gamme en 390 px (la majorité des votants) et un
 *  ordinateur (partenaires, jury, back-office). */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: process.env.APP_URL ?? 'http://localhost:3000',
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
      testIgnore: /vote\.spec\.ts/,
    },
  ],
  webServer: {
    command: 'pnpm dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
