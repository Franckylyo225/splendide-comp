/** Remet la base de développement à zéro, puis rejoue les migrations.
 *  Refuse de s'exécuter sur autre chose qu'une base locale. */
import './charger-env';
import { execFileSync } from 'node:child_process';
import postgres from 'postgres';

async function main() {
  const url = process.env.DATABASE_URL_MIGRATION ?? process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL_MIGRATION est requis.');

  const hote = new URL(url).hostname;
  if (!['localhost', '127.0.0.1', '::1'].includes(hote)) {
    throw new Error(`Refus : ${hote} n'est pas une base locale. Ce script efface tout.`);
  }

  const sql = postgres(url, { max: 1 });
  try {
    await sql.unsafe(`
      DROP SCHEMA IF EXISTS drizzle CASCADE;
      DROP SCHEMA public CASCADE;
      CREATE SCHEMA public;
      GRANT USAGE ON SCHEMA public TO splendide_app;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public
        GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO splendide_app;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public
        GRANT USAGE, SELECT ON SEQUENCES TO splendide_app;
    `);
    console.log('Schéma vidé.');
  } finally {
    await sql.end();
  }

  execFileSync('pnpm', ['db:migrate'], { stdio: 'inherit' });
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
