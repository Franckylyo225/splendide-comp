import './scripts/charger-env';
import { defineConfig } from 'drizzle-kit';

/** Les migrations s'exécutent avec le propriétaire de la base, pas avec le rôle
 *  applicatif : celui-ci n'a volontairement aucun droit de DDL. */
export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL_MIGRATION ?? process.env.DATABASE_URL!,
  },
  verbose: true,
  strict: true,
});
