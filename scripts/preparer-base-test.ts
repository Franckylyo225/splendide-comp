/** Crée et migre la base de test si besoin. Appelée avant `vitest`, pour que
 *  `pnpm test` soit autonome sur un poste neuf. */
import './charger-env';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';

const BASE_TEST = 'splendide_test';

function urlAvecBase(url: string, base: string): string {
  const u = new URL(url);
  u.pathname = '/' + base;
  return u.toString();
}

async function main() {
  const urlProprietaire = process.env.DATABASE_URL_MIGRATION ?? process.env.DATABASE_URL;
  if (!urlProprietaire) throw new Error('DATABASE_URL_MIGRATION est requis.');

  const admin = postgres(urlAvecBase(urlProprietaire, 'postgres'), { max: 1 });
  try {
    const [existe] = await admin`select 1 from pg_database where datname = ${BASE_TEST}`;
    if (!existe) {
      await admin.unsafe(`CREATE DATABASE ${BASE_TEST}`);
      console.log(`Base ${BASE_TEST} créée.`);
    }
  } finally {
    await admin.end();
  }

  const cible = postgres(urlAvecBase(urlProprietaire, BASE_TEST), { max: 1 });
  try {
    // Le rôle applicatif doit exister aussi dans la base de test pour que les
    // révocations du journal d'audit soient réellement vérifiées.
    await cible.unsafe(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'splendide_app') THEN
          CREATE ROLE splendide_app LOGIN PASSWORD 'splendide_dev';
        END IF;
      END $$;
      GRANT USAGE ON SCHEMA public TO splendide_app;
    `);
    await migrate(drizzle(cible), { migrationsFolder: './drizzle' });
  } finally {
    await cible.end();
  }
  console.log(`Base de test ${BASE_TEST} à jour.`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
