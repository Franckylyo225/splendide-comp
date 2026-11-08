import { desc, eq, sql as raw } from 'drizzle-orm';
import { db } from '@/db/client';
import { editions, reglesDeVote } from '@/db/schema';
import { jourDeVote } from '@/lib/format/date';

/** Données du tableau de bord.
 *  Aucune mise en cache : pendant la finale, l'équipe doit voir ce qui se passe
 *  maintenant, pas il y a une minute. */

export type Indicateur = {
  cle: string;
  libelle: string;
  valeur: string;
  detail: string;
};

/** L'édition pilotée par le back-office est celle qui est en ligne, pas le
 *  brouillon de l'année suivante : c'est celle dont on ouvre et ferme les
 *  votes. Les éditions en préparation se gèrent depuis l'écran Éditions. */
export async function editionPilotee() {
  const [publiee] = await db
    .select({ edition: editions, regles: reglesDeVote })
    .from(editions)
    .leftJoin(reglesDeVote, eq(reglesDeVote.editionId, editions.id))
    .where(eq(editions.estPubliee, true))
    .orderBy(desc(editions.annee))
    .limit(1);
  if (publiee) return publiee;

  // Aucune édition publiée : on pilote la plus récente, quelle qu'elle soit.
  const [derniere] = await db
    .select({ edition: editions, regles: reglesDeVote })
    .from(editions)
    .leftJoin(reglesDeVote, eq(reglesDeVote.editionId, editions.id))
    .orderBy(desc(editions.annee))
    .limit(1);
  return derniere ?? null;
}

export async function indicateurs(editionId: string) {
  const jour = jourDeVote();

  const [chiffres] = await db.execute<{
    aujourdhui: number;
    hier: number;
    total: number;
    votants: number;
    invalides: number;
    hors_ci: number;
  }>(raw`
    select
      count(*) filter (where jour_vote = ${jour} and etat = 'valide')::int as aujourdhui,
      count(*) filter (where jour_vote = (${jour}::date - 1) and etat = 'valide')::int as hier,
      count(*) filter (where etat = 'valide')::int as total,
      count(distinct votant_id) filter (where etat = 'valide')::int as votants,
      count(*) filter (where etat = 'invalide')::int as invalides,
      count(*) filter (where etat = 'valide' and pays is distinct from 'CI')::int as hors_ci
    from votes where edition_id = ${editionId}`);

  const [otp] = await db.execute<{ demandes: number; valides: number }>(raw`
    select count(*)::int as demandes, count(*) filter (where valide_le is not null)::int as valides
    from otp_demandes o
    join participations p on p.id = o.participation_id
    where p.edition_id = ${editionId}`);

  const total = Number(chiffres?.total ?? 0);
  const aujourdhui = Number(chiffres?.aujourdhui ?? 0);
  const hier = Number(chiffres?.hier ?? 0);
  const invalides = Number(chiffres?.invalides ?? 0);
  const demandes = Number(otp?.demandes ?? 0);

  const evolution =
    hier > 0 ? `${aujourdhui >= hier ? '+' : ''}${Math.round(((aujourdhui - hier) / hier) * 100)} % vs hier` : 'premier jour';

  const pourcent = (n: number, d: number) => (d > 0 ? `${Math.round((n / d) * 100)} %` : '—');

  const liste: Indicateur[] = [
    { cle: 'aujourdhui', libelle: 'Votes aujourd’hui', valeur: aujourdhui.toLocaleString('fr-FR'), detail: evolution },
    { cle: 'total', libelle: 'Votes validés (total)', valeur: total.toLocaleString('fr-FR'), detail: 'depuis l’ouverture' },
    {
      cle: 'votants',
      libelle: 'Votants uniques',
      valeur: Number(chiffres?.votants ?? 0).toLocaleString('fr-FR'),
      detail: 'numéros vérifiés',
    },
    {
      cle: 'otp',
      libelle: 'Complétion OTP',
      valeur: pourcent(Number(otp?.valides ?? 0), demandes),
      detail: 'cible ≥ 85 %',
    },
    {
      cle: 'diaspora',
      libelle: 'Hors +225',
      valeur: pourcent(Number(chiffres?.hors_ci ?? 0), total),
      detail: 'diaspora, liste blanche',
    },
    {
      cle: 'invalides',
      libelle: 'Votes invalidés',
      valeur: pourcent(invalides, total + invalides),
      detail: 'cible ≤ 2 %',
    },
  ];

  return liste;
}

/** Votes validés par heure, sur le jour en cours, à l'heure d'Abidjan. */
export async function votesParHeure(editionId: string) {
  const lignes = await db.execute<{ heure: number; n: number }>(raw`
    select extract(hour from cree_le at time zone 'Africa/Abidjan')::int as heure,
           count(*)::int as n
    from votes
    where edition_id = ${editionId} and etat = 'valide' and jour_vote = ${jourDeVote()}
    group by 1 order by 1`);

  const parHeure = new Map(lignes.map((l) => [Number(l.heure), Number(l.n)]));
  return Array.from({ length: 24 }, (_, h) => ({ heure: h, n: parHeure.get(h) ?? 0 }));
}

type LigneTop = {
  categorie: string;
  prenom: string;
  nom: string;
  numero: number;
  votes: number;
};

export async function topParCategorie(editionId: string) {
  const lignes = await db.execute<LigneTop>(raw`
    select cat.nom as categorie, c.prenom, c.nom, p.ordre_affichage as numero,
           coalesce(cv.votes_valides, 0)::int as votes
    from participations p
    join candidates c on c.id = p.candidate_id
    join categories cat on cat.id = p.categorie_id
    left join compteurs_votes cv on cv.participation_id = p.id
    where p.edition_id = ${editionId} and p.statut = 'finaliste'
    order by cat.ordre, votes desc`);

  const parCategorie = new Map<string, LigneTop[]>();
  for (const l of lignes as unknown as LigneTop[]) {
    const courant = parCategorie.get(l.categorie) ?? [];
    if (courant.length < 5) parCategorie.set(l.categorie, [...courant, l]);
  }
  return [...parCategorie.entries()].map(([categorie, top]) => ({ categorie, top }));
}

export async function anomaliesOuvertes(editionId: string) {
  return db.execute<{
    id: string;
    type: string;
    score: string;
    details: Record<string, unknown>;
    numero: number;
  }>(raw`
    select a.id, a.type, a.score, a.details, p.ordre_affichage as numero
    from anomalies a
    left join participations p on p.id = a.participation_id
    where a.edition_id = ${editionId} and a.traitee_le is null
    order by a.score desc limit 10`);
}

export async function avancementJury(editionId: string) {
  const [l] = await db.execute<{
    jures: number;
    criteres: number;
    finalistes: number;
    notes_validees: number;
    jures_complets: number;
  }>(raw`
    with j as (select id from jures where edition_id = ${editionId}),
         cr as (select count(*)::int n from criteres_jury where edition_id = ${editionId}),
         f as (select count(*)::int n from participations
               where edition_id = ${editionId} and statut = 'finaliste'),
         v as (select n.jure_id, count(*)::int n from notes n
               join j on j.id = n.jure_id where n.etat in ('validee','verrouillee')
               group by 1)
    select (select count(*) from j)::int as jures,
           (select n from cr)::int as criteres,
           (select n from f)::int as finalistes,
           coalesce((select sum(n) from v), 0)::int as notes_validees,
           coalesce((select count(*) from v where n >= (select n from cr) * (select n from f)), 0)::int
             as jures_complets`);

  const criteres = Number(l?.criteres ?? 0);
  const finalistes = Number(l?.finalistes ?? 0);
  return {
    jures: Number(l?.jures ?? 0),
    juresComplets: Number(l?.jures_complets ?? 0),
    fichesValidees: criteres > 0 ? Math.floor(Number(l?.notes_validees ?? 0) / criteres) : 0,
    fichesAttendues: finalistes * Number(l?.jures ?? 0),
  };
}

export async function demandesNonTraitees() {
  const [l] = await db.execute<{ n: number }>(
    raw`select count(*)::int as n from demandes where etat = 'nouveau'`,
  );
  return Number(l?.n ?? 0);
}

/** Garde-fous désactivés pour la recette. Tant qu'il en reste un, le
 *  back-office l'affiche en haut du tableau de bord : on ne doit pas
 *  découvrir le soir de l'ouverture que le vote n'est pas vérifié. */
export async function gardeFousDesactives(editionId: string) {
  const [regles] = await db
    .select({ exigeOtp: reglesDeVote.exigeOtp })
    .from(reglesDeVote)
    .where(eq(reglesDeVote.editionId, editionId))
    .limit(1);

  const comptes = await db.execute<{ email: string; role: string }>(raw`
    select email, role from utilisateurs
    where desactive_le is null and deux_facteurs_actif = false
      and role in ('super_admin', 'moderateur')`);

  const manques: string[] = [];
  if (regles && !regles.exigeOtp) {
    manques.push(
      'Le vote ne demande aucun code : n’importe quel numéro, même pas le sien, permet de voter.',
    );
  }
  if (comptes.length > 0) {
    manques.push(
      `${comptes.length} compte(s) sensible(s) sans second facteur : ${comptes
        .map((c) => c.email)
        .join(', ')}.`,
    );
  }
  return manques;
}
