import postgres from 'postgres';

/** Outils des parcours de vote.
 *
 *  Le vote se fait en un clic et son unicité tient à l'**appareil** : un
 *  identifiant que le serveur pose en cookie signé au premier passage. Dans
 *  Playwright, un contexte de navigateur neuf vaut donc un appareil neuf — c'est
 *  l'isolation dont les parcours ont besoin, et elle est gratuite.
 *
 *  Les votes du jeu de données ont un appareil préfixé `demo-` ; ceux des
 *  parcours sont des UUID. C'est ce qui permet de n'effacer que les siens. */

let sql: ReturnType<typeof postgres> | undefined;

export function base() {
  sql ??= postgres(
    process.env.DATABASE_URL_MIGRATION ?? process.env.DATABASE_URL ?? '',
    { max: 2, onnotice: () => {} },
  );
  return sql;
}

export async function fermerBase() {
  await sql?.end();
  sql = undefined;
}

/** Une adresse IP par test. L'IP n'est plus la clé d'unicité du vote, mais elle
 *  reste un plafond journalier : sans adresses distinctes, les parcours se
 *  bloqueraient les uns les autres au bout de quarante votes. */
export function ipUnique(): string {
  // Les adresses sont tronquées au /24 avant d'être comptées : il faut donc que
  // les trois premiers octets diffèrent d'un test à l'autre.
  const o = () => Math.floor(Math.random() * 256);
  return `10.${o()}.${o()}.5`;
}

/** Efface les votes posés par les parcours, et eux seuls : ceux du jeu de
 *  données portent un appareil `demo-…`. */
export async function effacerVotesDEssai() {
  await base()`delete from votes where appareil is not null and appareil not like 'demo-%'`;
  await base()`
    update compteurs_votes c
       set votes_valides = (select count(*) from votes v
                             where v.participation_id = c.participation_id
                               and v.etat = 'valide'),
           maj_le = now()`;
}

/** La fenêtre de vote **est** l'état de l'édition : il n'y a plus de phase à
 *  poser. Ces quatre fonctions sont donc tout ce qu'il faut pour mettre une
 *  édition dans l'état voulu. */
export async function ouvrirVotes(annee = 2026) {
  await base()`
    update editions set est_publiee = true, resultats_publies_le = null,
                        ouverture_votes = now() - interval '1 hour',
                        fermeture_votes = now() + interval '14 days'
    where annee = ${annee}`;
}

export async function fermerVotes(annee = 2026) {
  await base()`
    update editions set ouverture_votes = now() - interval '14 days',
                        fermeture_votes = now() - interval '1 hour'
    where annee = ${annee}`;
}

export async function votesAVenir(annee = 2026) {
  await base()`
    update editions set ouverture_votes = now() + interval '7 days',
                        fermeture_votes = now() + interval '21 days'
    where annee = ${annee}`;
}

export async function retirerDuSite(annee = 2026) {
  await base()`update editions set est_publiee = false where annee = ${annee}`;
}

export async function slugsFinalistes(annee = 2026) {
  const lignes = await base()`
    select c.slug, cat.code as categorie
    from participations p
    join candidates c on c.id = p.candidate_id
    join categories cat on cat.id = p.categorie_id
    join editions e on e.id = p.edition_id
    where e.annee = ${annee} and p.publiee_le is not null
    order by p.ordre_affichage`;
  return lignes as unknown as { slug: string; categorie: string }[];
}

/** Nombre de voix valides reçues par une finaliste. */
export async function votesRecus(slug: string) {
  const [ligne] = await base()`
    select count(*)::int as n from votes v
    join participations p on p.id = v.participation_id
    join candidates c on c.id = p.candidate_id
    where c.slug = ${slug} and v.etat = 'valide'`;
  return Number(ligne.n);
}

/** Les lectures sont mises en cache (CACHE_TTL=1 s en recette) et servies
 *  pendant leur régénération. Après un changement de réglage, il faut laisser
 *  l'entrée expirer, déclencher sa régénération, puis la laisser aboutir. */
export async function rechauffer(chemin: string) {
  const racine = process.env.PW_BASE_URL ?? 'http://127.0.0.1:3010';
  // En développement, la régénération recompile : deux passes valent mieux
  // qu'une, et l'attente est franche.
  for (let i = 0; i < 2; i++) {
    await new Promise((r) => setTimeout(r, 1300));
    await fetch(racine + chemin).catch(() => {});
    await new Promise((r) => setTimeout(r, 1500));
  }
}
