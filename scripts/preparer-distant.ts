/** Prépare une base PostgreSQL gérée (Supabase, Neon…) à recevoir le projet.
 *
 *  À lancer **une seule fois**, avant la première migration, avec le
 *  propriétaire de la base (`DATABASE_URL_MIGRATION`). Il ne crée aucune
 *  table : il pose seulement le rôle applicatif et ses droits, que les
 *  migrations supposent déjà présents.
 *
 *  Le rôle, son mot de passe et la base sont lus dans `DATABASE_URL` : les
 *  deux variables ne peuvent donc pas se contredire. Si vous changez l'une,
 *  relancez ce script.
 *
 *  Ce script ne détruit rien et se relance sans dommage.
 */
import './charger-env';
import postgres from 'postgres';
import { optionsConnexion } from '../src/db/connexion';

async function main() {
  const urlProprietaire = process.env.DATABASE_URL_MIGRATION;
  const urlApplicative = process.env.DATABASE_URL;

  if (!urlProprietaire || !urlApplicative) {
    throw new Error(
      'DATABASE_URL_MIGRATION (propriétaire) et DATABASE_URL (site) sont requis tous les deux.',
    );
  }

  const app = new URL(urlApplicative);
  const motDePasse = decodeURIComponent(app.password);

  // Le routeur de connexions de Supabase (Supavisor) veut un nom
  // d'utilisateur de la forme « role.referenceduprojet » : la référence lui
  // dit à quel projet router, elle ne fait pas partie du nom du rôle. Sur un
  // PostgreSQL ordinaire, le nom d'utilisateur est le rôle, point.
  const brut = decodeURIComponent(app.username);
  const role = app.hostname.includes('pooler') ? (brut.split('.')[0] ?? brut) : brut;

  // La migration 0001 nomme le rôle en toutes lettres dans ses GRANT : elle
  // échouerait sur un rôle appelé autrement, à mi-parcours de la chaîne.
  if (role !== 'splendide_app') {
    throw new Error(
      `Le rôle applicatif doit s'appeler « splendide_app » (reçu : « ${role || 'aucun'} ») : ` +
        'la migration 0001 lui accorde ses droits par son nom.',
    );
  }
  if (!motDePasse) {
    throw new Error(
      `DATABASE_URL doit porter le mot de passe de ${role} : c'est lui qui sera posé sur le rôle.`,
    );
  }
  if (motDePasse.length < 16) {
    // Ce rôle lit les votes et les comptes. Un mot de passe court sur une base
    // ouverte sur l'internet n'est pas une opinion de style.
    throw new Error(
      `Mot de passe de ${role} trop court (${motDePasse.length} caractères). Minimum 16.`,
    );
  }

  const proprietaire = new URL(urlProprietaire);
  if (proprietaire.hostname !== app.hostname && !proprietaire.hostname.includes('pooler')) {
    console.warn(
      `Attention : le propriétaire pointe sur ${proprietaire.hostname} et le site sur ${app.hostname}.`,
    );
  }

  const sql = postgres(urlProprietaire, optionsConnexion(urlProprietaire, { max: 1 }));

  try {
    const [{ version }] = await sql<{ version: string }[]>`select version()`;
    console.log(version.split(' ').slice(0, 2).join(' '));

    // Le rôle du site : il se connecte, et c'est tout. Aucun droit de DDL,
    // aucune création de base, aucun héritage de superutilisateur.
    await sql.unsafe(`
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = ${literal(role)}) THEN
          EXECUTE format('ALTER ROLE %I LOGIN PASSWORD %L', ${literal(role)}, ${literal(motDePasse)});
          RAISE NOTICE 'Rôle % : mot de passe mis à jour.', ${literal(role)};
        ELSE
          EXECUTE format('CREATE ROLE %I LOGIN PASSWORD %L', ${literal(role)}, ${literal(motDePasse)});
          RAISE NOTICE 'Rôle % créé.', ${literal(role)};
        END IF;
      END
      $$;
    `);

    // Les droits que les migrations supposent déjà en place. Les droits par
    // défaut valent pour les tables **à venir** : sans eux, la migration 0000
    // créerait seize tables auxquelles le site n'aurait pas accès.
    await sql.unsafe(`
      GRANT USAGE ON SCHEMA public TO ${quote(role)};
      ALTER DEFAULT PRIVILEGES IN SCHEMA public
        GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ${quote(role)};
      ALTER DEFAULT PRIVILEGES IN SCHEMA public
        GRANT USAGE, SELECT ON SEQUENCES TO ${quote(role)};
    `);

    const [{ n }] = await sql<{ n: number }[]>`
      select count(*)::int as n from pg_tables where schemaname = 'public'`;

    console.log(`Rôle ${role} prêt, droits posés. ${n} table(s) dans public.`);
    console.log(
      n === 0
        ? 'Base vierge : lancez maintenant « pnpm db:migrate ».'
        : 'Des tables existent déjà : vérifiez que « pnpm db:migrate » n’a rien à rattraper.',
    );
  } finally {
    await sql.end();
  }
}

/** Littéral SQL échappé, pour un identifiant ou un mot de passe inséré dans
 *  un bloc PL/pgSQL : les paramètres liés n'y sont pas permis. */
function literal(valeur: string): string {
  return `'${valeur.replace(/'/g, "''")}'`;
}

/** Identifiant SQL entre guillemets. */
function quote(nom: string): string {
  return `"${nom.replace(/"/g, '""')}"`;
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
