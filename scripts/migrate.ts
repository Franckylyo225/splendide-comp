/** Applique les migrations avec le propriétaire de la base.
 *  Le rôle applicatif n'a volontairement aucun droit de DDL. */
import './charger-env';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { optionsConnexion } from '../src/db/connexion';

async function main() {
  const url = process.env.DATABASE_URL_MIGRATION ?? process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL_MIGRATION ou DATABASE_URL est requis.');

  // Les migrations font du DDL : elles passent par la connexion directe ou
  // par le pool **en mode session**, jamais par le mode transaction.
  const client = postgres(url, optionsConnexion(url, { max: 1 }));
  try {
    await migrate(drizzle(client), { migrationsFolder: './drizzle' });
    console.log('Migrations appliquées.');
  } finally {
    await client.end();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
