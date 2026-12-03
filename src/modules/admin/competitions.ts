import { desc, eq, sql as raw } from 'drizzle-orm';
import { db } from '@/db/client';
import { editions } from '@/db/schema';
import { jourDeVote } from '@/lib/format/date';
import { statutEdition, type StatutEdition } from '@/modules/edition/statut';

/** Les données du back-office simplifié.
 *
 *  Aucune mise en cache : pendant la finale, l'équipe doit voir ce qui se passe
 *  maintenant, pas il y a une minute.
 *
 *  Un principe traverse ce module : le statut d'une édition n'est **jamais** lu
 *  en base, il est toujours déduit de ses dates par `statutEdition()`. C'est ce
 *  qui fait que les bascules se font seules et qu'aucun écran ne peut afficher
 *  un état que la base contredirait.
 */

export type CarteCompetition = {
  id: string;
  annee: number;
  libelle: string;
  statut: StatutEdition;
  estPubliee: boolean;
  /** En ISO : ces objets traversent la frontière serveur/client. */
  ouverture: string | null;
  fermeture: string | null;
  nbFinalistes: number;
  nbVotes: number;
};

export async function listeCompetitions(): Promise<CarteCompetition[]> {
  const maintenant = new Date();

  const lignes = await db.execute<{
    id: string;
    annee: number;
    libelle: string;
    est_publiee: boolean;
    ouverture_votes: string | null;
    fermeture_votes: string | null;
    resultats_publies_le: string | null;
    nb_finalistes: number;
    nb_votes: number;
  }>(raw`
    select e.id, e.annee, e.libelle, e.est_publiee,
           e.ouverture_votes, e.fermeture_votes, e.resultats_publies_le,
           (select count(*) from participations p where p.edition_id = e.id)::int as nb_finalistes,
           (select count(*) from votes v
             where v.edition_id = e.id and v.etat = 'valide')::int as nb_votes
    from editions e
    order by e.annee desc`);

  return lignes.map((l) => ({
    id: l.id,
    annee: Number(l.annee),
    libelle: l.libelle,
    statut: statutEdition(
      {
        estPubliee: l.est_publiee,
        ouvertureVotes: l.ouverture_votes ? new Date(l.ouverture_votes) : null,
        fermetureVotes: l.fermeture_votes ? new Date(l.fermeture_votes) : null,
        resultatsPubliesLe: l.resultats_publies_le ? new Date(l.resultats_publies_le) : null,
      },
      maintenant,
    ),
    estPubliee: l.est_publiee,
    ouverture: l.ouverture_votes ? new Date(l.ouverture_votes).toISOString() : null,
    fermeture: l.fermeture_votes ? new Date(l.fermeture_votes).toISOString() : null,
    nbFinalistes: Number(l.nb_finalistes),
    nbVotes: Number(l.nb_votes),
  }));
}

export type Competition = {
  id: string;
  annee: number;
  libelle: string;
  description: string | null;
  lieuCeremonie: string | null;
  statut: StatutEdition;
  estPubliee: boolean;
  ouverture: Date | null;
  fermeture: Date | null;
  resultatsPubliesLe: Date | null;
  partPublic: number;
  partJury: number;
  plafondVotesParIpJour: number;
};

export async function competitionParAnnee(annee: number): Promise<Competition | null> {
  const [e] = await db.select().from(editions).where(eq(editions.annee, annee)).limit(1);
  if (!e) return null;

  return {
    id: e.id,
    annee: e.annee,
    libelle: e.libelle,
    description: e.description,
    lieuCeremonie: e.lieuCeremonie,
    statut: statutEdition(e, new Date()),
    estPubliee: e.estPubliee,
    ouverture: e.ouvertureVotes,
    fermeture: e.fermetureVotes,
    resultatsPubliesLe: e.resultatsPubliesLe,
    partPublic: Number(e.partPublic),
    partJury: Number(e.partJury),
    plafondVotesParIpJour: e.plafondVotesParIpJour,
  };
}

/** La compétition que le back-office ouvre par défaut : la plus récente qui ne
 *  soit pas déjà proclamée, sinon la plus récente tout court. */
export async function competitionCourante(): Promise<Competition | null> {
  const [enCours] = await db
    .select({ annee: editions.annee })
    .from(editions)
    .where(raw`${editions.resultatsPubliesLe} is null`)
    .orderBy(desc(editions.annee))
    .limit(1);

  if (enCours) return competitionParAnnee(enCours.annee);

  const [derniere] = await db
    .select({ annee: editions.annee })
    .from(editions)
    .orderBy(desc(editions.annee))
    .limit(1);
  return derniere ? competitionParAnnee(derniere.annee) : null;
}

/* ------------------------------------------------------------------ */
/* Onglet Finalistes                                                   */
/* ------------------------------------------------------------------ */

export type FinalisteAdmin = {
  participationId: string;
  candidateId: string;
  prenom: string;
  nom: string;
  slug: string;
  numero: number;
  categorieId: string | null;
  categorie: string | null;
  activite: string | null;
  presentation: string | null;
  photoUrl: string | null;
  videoRef: string | null;
  noteJurySur20: number | null;
  publiee: boolean;
  votes: number;
};

export async function finalistesDe(editionId: string): Promise<FinalisteAdmin[]> {
  const lignes = await db.execute<{
    participation_id: string;
    candidate_id: string;
    prenom: string;
    nom: string;
    slug: string;
    numero: number;
    categorie_id: string | null;
    categorie: string | null;
    activite: string | null;
    presentation: string | null;
    photo_url: string | null;
    video_ref: string | null;
    note_jury_sur20: string | null;
    publiee_le: string | null;
    votes: number;
  }>(raw`
    select p.id as participation_id, c.id as candidate_id, c.prenom, c.nom, c.slug,
           p.ordre_affichage as numero, p.categorie_id, cat.nom as categorie,
           c.activite, p.presentation,
           coalesce(p.photo_url, c.photo_url) as photo_url,
           p.video_ref, p.note_jury_sur20, p.publiee_le,
           coalesce(cv.votes_valides, 0)::int as votes
    from participations p
    join candidates c on c.id = p.candidate_id
    left join categories cat on cat.id = p.categorie_id
    left join compteurs_votes cv on cv.participation_id = p.id
    where p.edition_id = ${editionId}
    order by p.ordre_affichage, c.nom`);

  return lignes.map((l) => ({
    participationId: l.participation_id,
    candidateId: l.candidate_id,
    prenom: l.prenom,
    nom: l.nom,
    slug: l.slug,
    numero: Number(l.numero),
    categorieId: l.categorie_id,
    categorie: l.categorie,
    activite: l.activite,
    presentation: l.presentation,
    photoUrl: l.photo_url,
    videoRef: l.video_ref,
    noteJurySur20: l.note_jury_sur20 === null ? null : Number(l.note_jury_sur20),
    publiee: l.publiee_le !== null,
    votes: Number(l.votes),
  }));
}

export async function categoriesDe(editionId: string) {
  return db.execute<{ id: string; code: string; nom: string }>(raw`
    select id, code, nom from categories where edition_id = ${editionId} order by ordre, nom`);
}

/* ------------------------------------------------------------------ */
/* Onglet Votes                                                        */
/* ------------------------------------------------------------------ */

export type LigneClassement = {
  rang: number;
  participationId: string;
  prenom: string;
  nom: string;
  numero: number;
  votes: number;
  /** Part des voix de **sa catégorie**, pas du total : c'est dans sa catégorie
   *  qu'une finaliste est classée. */
  pourcentage: number;
};

export type ClassementCategorie = {
  categorieId: string;
  categorie: string;
  total: number;
  lignes: LigneClassement[];
};

export async function classementEnDirect(editionId: string): Promise<ClassementCategorie[]> {
  const lignes = await db.execute<{
    categorie_id: string;
    categorie: string;
    participation_id: string;
    prenom: string;
    nom: string;
    numero: number;
    votes: number;
  }>(raw`
    select cat.id as categorie_id, cat.nom as categorie, p.id as participation_id,
           c.prenom, c.nom, p.ordre_affichage as numero,
           coalesce(cv.votes_valides, 0)::int as votes
    from participations p
    join candidates c on c.id = p.candidate_id
    join categories cat on cat.id = p.categorie_id
    left join compteurs_votes cv on cv.participation_id = p.id
    where p.edition_id = ${editionId}
    order by cat.ordre, votes desc, c.nom`);

  const parCategorie = new Map<string, ClassementCategorie>();
  for (const l of lignes) {
    const courant =
      parCategorie.get(l.categorie_id) ??
      { categorieId: l.categorie_id, categorie: l.categorie, total: 0, lignes: [] };
    courant.lignes.push({
      rang: courant.lignes.length + 1,
      participationId: l.participation_id,
      prenom: l.prenom,
      nom: l.nom,
      numero: Number(l.numero),
      votes: Number(l.votes),
      pourcentage: 0,
    });
    courant.total += Number(l.votes);
    parCategorie.set(l.categorie_id, courant);
  }

  // Les pourcentages se calculent une fois le total de la catégorie connu.
  for (const cat of parCategorie.values()) {
    for (const ligne of cat.lignes) {
      ligne.pourcentage = cat.total > 0 ? Math.round((ligne.votes / cat.total) * 1000) / 10 : 0;
    }
  }

  return [...parCategorie.values()];
}

/** Votes validés par jour : c'est la courbe où un pic anormal se voit.
 *  Les jours sans vote sont renvoyés à zéro, sinon la courbe mentirait en
 *  reliant deux jours distants comme s'ils étaient voisins. */
export async function votesParJour(editionId: string) {
  const lignes = await db.execute<{ jour: string; n: number }>(raw`
    select jour_vote::text as jour, count(*)::int as n
    from votes
    where edition_id = ${editionId} and etat = 'valide'
    group by 1 order by 1`);

  if (lignes.length === 0) return [] as { jour: string; n: number; estPic: boolean }[];

  const parJour = new Map(lignes.map((l) => [l.jour, Number(l.n)]));
  const premier = new Date(lignes[0].jour + 'T00:00:00Z');
  const dernier = new Date(lignes[lignes.length - 1].jour + 'T00:00:00Z');

  const serie: { jour: string; n: number }[] = [];
  for (let d = premier; d <= dernier; d = new Date(d.getTime() + 24 * 3600 * 1000)) {
    const jour = d.toISOString().slice(0, 10);
    serie.push({ jour, n: parJour.get(jour) ?? 0 });
  }

  // Un pic : plus du double de la médiane des autres jours. Repère grossier,
  // assumé comme tel — il attire l'œil, il ne décide rien.
  const valeurs = [...serie.map((j) => j.n)].sort((a, b) => a - b);
  const mediane = valeurs[Math.floor(valeurs.length / 2)] ?? 0;
  return serie.map((j) => ({ ...j, estPic: mediane > 0 && j.n > mediane * 2 }));
}

export async function totalVotesDuJour(editionId: string) {
  const [l] = await db.execute<{ n: number }>(raw`
    select count(*)::int as n from votes
    where edition_id = ${editionId} and etat = 'valide' and jour_vote = ${jourDeVote()}`);
  return Number(l?.n ?? 0);
}

/** Anomalies non traitées : ce que l'écran des votes doit montrer en premier.
 *  Un score élevé attire l'œil, il ne décide rien — c'est un humain qui
 *  invalide, avec un motif. */
export async function anomaliesOuvertes(editionId: string) {
  return db.execute<{
    id: string;
    type: string;
    score: string;
    details: Record<string, unknown>;
    numero: number | null;
    participation_id: string | null;
  }>(raw`
    select a.id, a.type, a.score, a.details, p.ordre_affichage as numero,
           a.participation_id
    from anomalies a
    left join participations p on p.id = a.participation_id
    where a.edition_id = ${editionId} and a.traitee_le is null
    order by a.score desc limit 10`);
}

/* ------------------------------------------------------------------ */
/* Onglet Résultats                                                    */
/* ------------------------------------------------------------------ */

/** Le classement final, calculé à la lecture et jamais stocké tant que les
 *  résultats ne sont pas proclamés. L'équipe voit donc immédiatement l'effet
 *  d'une note saisie ou d'une part modifiée. */
export async function classementFinal(competition: Competition) {
  const { classerCategorie } = await import('@/modules/results/score');

  const lignes = await db.execute<{
    categorie_id: string;
    categorie: string;
    participation_id: string;
    prenom: string;
    nom: string;
    numero: number;
    votes: number;
    note_jury_sur20: string | null;
    premier_vote: string | null;
  }>(raw`
    select cat.id as categorie_id, cat.nom as categorie, p.id as participation_id,
           c.prenom, c.nom, p.ordre_affichage as numero,
           coalesce(cv.votes_valides, 0)::int as votes,
           p.note_jury_sur20,
           (select min(v.cree_le) from votes v
             where v.participation_id = p.id and v.etat = 'valide') as premier_vote
    from participations p
    join candidates c on c.id = p.candidate_id
    join categories cat on cat.id = p.categorie_id
    left join compteurs_votes cv on cv.participation_id = p.id
    where p.edition_id = ${competition.id}
    order by cat.ordre, c.nom`);

  type LigneBrute = (typeof lignes)[number];
  const parCategorie = new Map<string, { categorie: string; lignes: LigneBrute[] }>();
  for (const l of lignes) {
    const courant = parCategorie.get(l.categorie_id) ?? { categorie: l.categorie, lignes: [] };
    courant.lignes.push(l);
    parCategorie.set(l.categorie_id, courant);
  }

  const parts = { public: competition.partPublic, jury: competition.partJury };

  return [...parCategorie.entries()].map(([categorieId, cat]) => {
    const classement = classerCategorie(
      cat.lignes.map((l) => ({
        participationId: l.participation_id,
        votes: Number(l.votes),
        noteJurySur20: l.note_jury_sur20 === null ? null : Number(l.note_jury_sur20),
        premierVoteLe: l.premier_vote ? new Date(l.premier_vote) : null,
      })),
      parts,
    );

    const parId = new Map(cat.lignes.map((l) => [l.participation_id, l]));
    return {
      categorieId,
      categorie: cat.categorie,
      lignes: classement.map((c) => {
        const info = parId.get(c.participationId)!;
        return { ...c, prenom: info.prenom, nom: info.nom, numero: Number(info.numero) };
      }),
    };
  });
}
