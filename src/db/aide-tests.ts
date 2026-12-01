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

/** Jeu minimal : une édition en ligne dont la fenêtre de vote est ouverte, deux
 *  catégories, une finaliste publiée, et un appareil. Renvoie les identifiants
 *  utiles.
 *
 *  Il n'y a plus de phase à poser : les dates **sont** l'état de l'édition. La
 *  fenêtre par défaut est celle de la finale 2027 ; passez `ouverture`,
 *  `fermeture` ou `estPubliee: false` pour éprouver les refus. */
export async function editionDeTest(
  sql: Sql,
  options?: {
    ouverture?: string;
    fermeture?: string;
    annee?: number;
    estPubliee?: boolean;
  },
) {
  const annee = options?.annee ?? 2026;
  // Dates fixes : un test qui dépend de l'heure qu'il est devient un test qui
  // échoue un jour sur trente sans qu'on sache pourquoi.
  const ouverture = options?.ouverture ?? '2027-01-20T00:00:00Z';
  const fermeture = options?.fermeture ?? '2027-02-03T23:59:59Z';
  const estPubliee = options?.estPubliee ?? true;

  const [edition] = await sql`
    insert into editions (annee, libelle, slug, est_publiee, ouverture_votes, fermeture_votes)
    values (${annee}, ${'Édition ' + annee}, ${String(annee)}, ${estPubliee},
            ${ouverture}, ${fermeture})
    returning id`;

  const [autodidacte] = await sql`
    insert into categories (edition_id, code, nom)
    values (${edition.id}, 'autodidacte', 'Autodidacte') returning id`;
  const [diplomee] = await sql`
    insert into categories (edition_id, code, nom)
    values (${edition.id}, 'diplomee', 'Diplômée') returning id`;

  const [candidate] = await sql`
    insert into candidates (prenom, nom, slug)
    values ('Sadia', 'Wongbe', ${'sadia-wongbe-' + annee}) returning id`;

  const [participation] = await sql`
    insert into participations (edition_id, candidate_id, categorie_id, publiee_le)
    values (${edition.id}, ${candidate.id}, ${autodidacte.id}, now())
    returning id`;

  return {
    editionId: edition.id as string,
    categorieAutodidacteId: autodidacte.id as string,
    categorieDiplomeeId: diplomee.id as string,
    candidateId: candidate.id as string,
    participationId: participation.id as string,
    /** Un appareil par jeu de test : les tests ne se gênent pas entre eux. */
    appareil: 'essai-' + Math.random().toString(36).slice(2),
  };
}
