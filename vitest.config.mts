import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Les parcours d'écran sont couverts par Playwright, pas par Vitest.
    exclude: ['e2e/**', 'node_modules/**'],
    // Les tests d'intégration parlent à la base splendide_test, préparée par
    // `pnpm db:test`, et chaque test s'exécute dans une transaction annulée.
    setupFiles: ['./scripts/charger-env.ts'],
    // La base de test est unique : les fichiers ne doivent pas se marcher dessus.
    fileParallelism: false,
  },
});
