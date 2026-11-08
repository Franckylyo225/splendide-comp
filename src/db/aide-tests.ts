/** Outils des tests d'intégration : chaque test s'exécute dans une transaction
 *  annulée, ce qui laisse la base de test immuable et les tests indépendants. */
import postgres from 'postgres';

const BASE_TEST = 'splendide_test';

function urlTest(): string {
  const base = process.env.DATABASE_URL_MIGRATION ?? process.env.DATABASE_URL ?? '';
  const u = new URL(base || 'postgres://localhost:5432/x');
  u.pathname = '/' + BASE_TEST;
  return u.toString();
}

export type Sql = postgres.TransactionSql<Record<string, unknown>>;

let client: ReturnType<typeof postgres> | undefined;

export function sqlTest() {
  client ??= postgres(urlTest(), { max: 2, onnotice: () => {} });
  return client;
}

export async function fermerTest() {
  await client?.end();
  client = undefined;
}

/** Exécute le corps dans une transaction toujours annulée. */
export async function dansUneTransaction<T>(corps: (sql: Sql) => Promise<T>): Promise<T> {
  const marqueur = Symbol('rollback');
  let resultat: T;
  try {
    await sqlTest().begin(async (sql) => {
      resultat = await corps(sql as Sql);
      throw marqueur;
    });
  } catch (e) {
    if (e !== marqueur) throw e;
  }
  return resultat!;
}

/** Jeu minimal : une édition en phase votes ouverts, deux catégories, une zone,
 *  une finaliste publiée, un votant vérifié. Renvoie les identifiants utiles. */
export async function editionDeTest(
  sql: Sql,
  options?: { phase?: string; ouverture?: string; fermeture?: string; annee?: number },
) {
  const annee = options?.annee ?? 2026;
  const phase = options?.phase ?? 'votes_ouverts';
  const ouverture = options?.ouverture ?? '2027-01-20T00:00:00Z';
  const fermeture = options?.fermeture ?? '2027-02-03T23:59:59Z';

  const [edition] = await sql`
    insert into editions (annee, libelle, slug, phase_courante, est_publiee)
    values (${annee}, ${'Édition ' + annee}, ${String(annee)}, ${sql.unsafe(`'${phase}'::phase_edition`)}, true)
    returning id`;

  const [zone] = await sql`
    insert into zones (edition_id, nom, slug) values (${edition.id}, 'Abidjan', 'abidjan')
    returning id`;

  const [autodidacte] = await sql`
    insert into categories (edition_id, code, nom)
    values (${edition.id}, 'autodidacte', 'Autodidacte') returning id`;
  const [diplomee] = await sql`
    insert into categories (edition_id, code, nom)
    values (${edition.id}, 'diplomee', 'Diplômée') returning id`;

  await sql`
    insert into regles_de_vote (edition_id, ouverture, fermeture, indicatifs_autorises)
    values (${edition.id}, ${ouverture}, ${fermeture}, ${sql.array(['225', '33'])})`;

  const [candidate] = await sql`
    insert into candidates (prenom, nom, slug)
    values ('Sadia', 'Wongbe', ${'sadia-wongbe-' + annee}) returning id`;

  const [participation] = await sql`
    insert into participations (edition_id, candidate_id, zone_id, categorie_id, statut, publiee_le)
    values (${edition.id}, ${candidate.id}, ${zone.id}, ${autodidacte.id}, 'finaliste', now())
    returning id`;

  const [votant] = await sql`
    insert into votants (telephone_hash, telephone_4, indicatif_pays)
    values (${'hash-' + annee + '-' + Math.random()}, '1234', '225') returning id`;

  return {
    editionId: edition.id as string,
    zoneId: zone.id as string,
    categorieAutodidacteId: autodidacte.id as string,
    categorieDiplomeeId: diplomee.id as string,
    candidateId: candidate.id as string,
    participationId: participation.id as string,
    votantId: votant.id as string,
  };
}
