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

const RACINE = process.env.PW_BASE_URL ?? 'http://127.0.0.1:3010';

/** Attend qu'une page **serve réellement** l'état voulu.
 *
 *  Les lectures sont mises en cache (CACHE_TTL = 1 s en recette) et servies
 *  pendant leur régénération : après un changement en base, la page montre
 *  encore l'ancien état pendant un instant.
 *
 *  La première version de cet outil faisait deux pauses fixes et espérait. Ça
 *  tenait tant qu'un seul fichier de parcours tournait ; dès que deux fichiers
 *  se suivaient, la régénération prenait plus longtemps que la pause et le
 *  parcours suivant échouait — sur un test différent à chaque fois, ce qui est
 *  la signature d'une attente mal fondée. On interroge donc la page jusqu'à ce
 *  qu'elle réponde ce qu'on attend, et on échoue avec une phrase lisible si ça
 *  n'arrive pas. */
export async function attendreLaPage(
  chemin: string,
  condition: (html: string) => boolean,
  attendu: string,
  limiteMs = 25_000,
): Promise<void> {
  const limite = Date.now() + limiteMs;
  let dernier = '';

  while (Date.now() < limite) {
    try {
      const reponse = await fetch(RACINE + chemin, { cache: 'no-store' });
      dernier = await reponse.text();
      if (condition(dernier)) return;
    } catch {
      // Le serveur recompile : on retentera.
    }
    await new Promise((r) => setTimeout(r, 400));
  }

  throw new Error(
    `${chemin} ne sert toujours pas « ${attendu} » après ${limiteMs / 1000} s ` +
      `(${dernier.length} octets reçus).`,
  );
}

/** Attend que la fiche d'une finaliste propose — ou ne propose plus — de voter. */
export async function attendreVote(slug: string, ouvert: boolean) {
  await attendreLaPage(
    `/vote/${slug}`,
    (html) => html.includes('Voter pour') === ouvert,
    ouvert ? 'le bouton Voter' : 'aucun bouton Voter',
  );
}

/** Attend qu'une page contienne — ou ne contienne plus — un texte. */
export async function attendreTexte(chemin: string, texte: string, present = true) {
  await attendreLaPage(
    chemin,
    (html) => html.includes(texte) === present,
    present ? texte : `l'absence de « ${texte} »`,
  );
}

/** Le message porté par une adresse de retour (`?ok=` ou `?e=`).
 *
 *  À lire avec `URLSearchParams`, jamais avec `decodeURIComponent` : celui-ci
 *  ne traduit pas le `+` en espace, et les deux encodages circulent dans le
 *  back-office — `URLSearchParams.toString()` écrit `+`, `encodeURIComponent`
 *  écrit `%20`. Les deux sont corrects côté serveur ; seule la lecture naïve
 *  s'y trompe. */
export function messageDeLAdresse(url: string): string {
  const parametres = new URL(url).searchParams;
  return parametres.get('ok') ?? parametres.get('e') ?? '';
}

/** Les deux parts du classement, en pourcentages entiers, telles qu'elles sont
 *  **réellement enregistrées**. Un test qui vérifie que le site publie les
 *  bonnes parts doit les lire ici, pas les coder en dur : le jeu de données
 *  peut changer, et un autre parcours peut les avoir modifiées. */
export async function partsEnBase(annee = 2026) {
  const [l] = await base()`select part_public, part_jury from editions where annee = ${annee}`;
  // Arrondir une part et déduire l'autre, comme le fait le site : arrondir les
  // deux séparément donnerait 101 %.
  const pourcentPublic = Math.round(Number(l.part_public) * 100);
  return { public: pourcentPublic, jury: 100 - pourcentPublic };
}

/** La première finaliste publiée : son slug et son nom affiché.
 *
 *  À préférer à un slug écrit en dur. Le jeu de données pose « Candidate 01 »,
 *  mais `pnpm importer-finalistes` le remplace par les vraies finalistes : un
 *  parcours qui nomme `candidate-01` échoue alors pour une raison qui n'a rien
 *  à voir avec ce qu'il vérifie. */
export async function premiereFinaliste(annee = 2026) {
  const [l] = await base()`
    select c.slug, c.prenom || ' ' || c.nom as nom
    from participations p
    join candidates c on c.id = p.candidate_id
    join editions e on e.id = p.edition_id
    where e.annee = ${annee} and p.publiee_le is not null
    order by p.ordre_affichage limit 1`;
  return l as unknown as { slug: string; nom: string };
}

/** Le nombre de finalistes publiées, lu en base. Un parcours qui vérifie
 *  qu'elles sont **toutes** sur une page ne doit pas coder leur nombre : il
 *  change avec le jeu de données (vingt placeholders) ou l'import (dix-sept
 *  vraies finalistes). */
export async function finalistesEnBase(annee = 2026) {
  return base()`
    select count(*)::int as n from participations p
    join editions e on e.id = p.edition_id
    where e.annee = ${annee} and p.publiee_le is not null` as unknown as Promise<{ n: number }[]>;
}
