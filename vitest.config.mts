import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Les parcours d'écran sont couverts par Playwright, pas par Vitest.
    exclude: ['e2e/**', 'node_modules/**'],
  },
});
