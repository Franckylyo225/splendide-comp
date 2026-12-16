/** Recopie les données de la base locale vers la base distante.
 *
 *  Le schéma, lui, vient des migrations : ce script ne transporte que des
 *  lignes. Il s'appuie sur `pg_dump` et `psql`, déjà installés avec
 *  PostgreSQL ; rien n'est réimplémenté en JavaScript.
 *
 *  Trois précautions, chacune pour une raison vécue :
 *
 *  1. **Il refuse une base distante déjà peuplée.** Écraser des votes réels
 *     par une copie de développement ne se rattrape pas. `--forcer` passe
 *     outre, et le dit.
 *  2. **Il neutralise le déclencheur de fenêtre de vote.** `votes_fenetre`
 *     refuse toute voix hors de la fenêtre : sans `splendide.ignorer_fenetre`,
 *     la reprise d'un historique échouerait ligne après ligne.
 *  3. **Il ne transporte pas `drizzle.__drizzle_migrations`.** L'état des
 *     migrations appartient à la base distante, qui les a jouées elle-même.
 *
 *  Usage : pnpm db:televerser [--forcer]
 *    DATABASE_URL_SOURCE    base locale à lire (défaut : DATABASE_URL_MIGRATION)
 *    DATABASE_URL_DISTANTE  base à remplir (propriétaire, pas le rôle du site)
 */
import './charger-env';
import { execFileSync } from 'node:child_process';
import postgres from 'postgres';
import { optionsConnexion } from '../src/db/connexion';

/** Tables dont les lignes ne se recopient pas, et pourquoi. */
const EXCLUES: string[] = [];

async function main() {
  const forcer = process.argv.includes('--forcer');
  const source = process.env.DATABASE_URL_SOURCE ?? process.env.DATABASE_URL_MIGRATION;
  const distante = process.env.DATABASE_URL_DISTANTE;

  if (!source) throw new Error('DATABASE_URL_SOURCE (ou DATABASE_URL_MIGRATION) est requis.');
  if (!distante) throw new Error('DATABASE_URL_DISTANTE est requis.');

  const hoteSource = new URL(source).hostname;
  if (!['localhost', '127.0.0.1', '::1'].includes(hoteSource)) {
    throw new Error(`La source doit être locale (reçu : ${hoteSource}).`);
  }

  const sql = postgres(distante, optionsConnexion(distante, { max: 1 }));
  try {
    const [{ n: tables }] = await sql<{ n: number }[]>`
      select count(*)::int as n from pg_tables where schemaname = 'public'`;
    if (tables === 0) {
      throw new Error('La base distante est vide : lancez « pnpm db:migrate » dessus d’abord.');
    }

    const [{ n: voix }] = await sql<{ n: number }[]>`select count(*)::int as n from votes`;
    const [{ n: lignes }] = await sql<{ n: number }[]>`select count(*)::int as n from candidates`;

    if ((voix > 0 || lignes > 0) && !forcer) {
      throw new Error(
        `La base distante contient déjà ${lignes} candidate(s) et ${voix} voix. ` +
          'Ce script efface avant de recopier. Relancez avec --forcer si c’est voulu.',
      );
    }
    if (voix > 0) {
      console.warn(`ATTENTION : ${voix} voix vont être effacées sur la base distante.`);
    }
  } finally {
    await sql.end();
  }

  console.log('Lecture de la base locale…');
  const vidage = execFileSync(
    'pg_dump',
    [
      source,
      '--data-only',
      '--schema=public',
      ...EXCLUES.flatMap((t) => ['--exclude-table-data', `public.${t}`]),
    ],
    { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024 },
  );

  // Pas de `--disable-triggers` : pg_dump l'implémente par
  // `ALTER TABLE ... DISABLE TRIGGER ALL`, qui touche les déclencheurs système
  // des clés étrangères et demande donc le superutilisateur — on ne l'a pas
  // sur une base gérée. `session_replication_role = 'replica'` obtient le même
  // silence sans ce droit : ni les clés étrangères, ni le déclencheur de
  // fenêtre de vote, ni le chaînage du journal d'audit ne se déclenchent, et
  // les lignes d'audit arrivent donc avec leur empreinte d'origine, intacte.
  // Remis à 'origin' à la fin : une session laissée en 'replica' accepterait
  // ensuite n'importe quoi.
  const script = [
    "SET session_replication_role = 'replica';",
    "SET splendide.ignorer_fenetre = 'on';",
    'BEGIN;',
    ...EXCLUES.map(() => ''),
    'TRUNCATE TABLE ' +
      [
        'resultats',
        'anomalies',
        'votes',
        'compteurs_votes',
        'consentements',
        'medias',
        'participations',
        'prix',
        'categories',
        'contenus',
        'demandes',
        'candidates',
        'partenaires',
        'editions',
        'utilisateurs',
        'journal_audit',
      ].join(', ') +
      ' RESTART IDENTITY CASCADE;',
    vidage
      .split('\n')
      .filter((l) => !/^(SET|SELECT pg_catalog\.set_config|--)/.test(l.trim()))
      .join('\n'),
    'COMMIT;',
    "SET session_replication_role = 'origin';",
  ].join('\n');

  console.log('Écriture sur la base distante…');
  execFileSync('psql', [distante, '--quiet', '--set', 'ON_ERROR_STOP=1', '--file', '-'], {
    input: script,
    stdio: ['pipe', 'inherit', 'inherit'],
    maxBuffer: 512 * 1024 * 1024,
  });

  const verif = postgres(distante, optionsConnexion(distante, { max: 1 }));
  try {
    const [c] = await verif<{ candidates: number; votes: number; partenaires: number }[]>`
      select (select count(*)::int from candidates) as candidates,
             (select count(*)::int from votes) as votes,
             (select count(*)::int from partenaires) as partenaires`;
    console.log(
      `Terminé : ${c.candidates} candidates, ${c.votes} voix, ${c.partenaires} partenaires.`,
    );
    console.log('Vérifiez la chaîne du journal avec « pnpm verif-audit » sur la base distante.');
  } finally {
    await verif.end();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
