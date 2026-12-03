import { and, asc, count, eq, inArray, min, sql as raw } from 'drizzle-orm';
import { db } from '@/db/client';
import {
  candidates,
  categories,
  editions,
  participations,
  prix,
  resultats,
  votes,
} from '@/db/schema';
import { detailSql } from '@/lib/erreurs';
import { statutEdition } from '@/modules/edition/statut';
import { classerCategorie, classerVotePublic, type LigneClassement } from './score';

/** Prépare les données, appelle le calcul pur, et fige le résultat.
 *
 *  Rien n'est écrit tant que l'équipe n'a pas proclamé : l'écran montre
 *  d'abord ce que donnerait la publication, recalculé à chaque affichage. Une
 *  fois proclamés, les scores ne bougent plus — la page publique les lit, elle
 *  ne recalcule jamais.
 */

export type LigneResultat = LigneClassement & {
  prenom: string;
  nom: string;
  numero: number;
};

export type ClassementCategorie = {
  categorieId: string;
  categorie: string;
  lignes: LigneResultat[];
};

async function donneesEdition(editionId: string) {
  const [edition] = await db.select().from(editions).where(eq(editions.id, editionId)).limit(1);
  if (!edition) return null;

  const lesCategories = await db
    .select()
    .from(categories)
    .where(eq(categories.editionId, editionId))
    .orderBy(asc(categories.ordre));

  // Être publiée, c'est être en lice : il n'y a plus de statut de candidate.
  const finalistes = await db
    .select({
      participationId: participations.id,
      categorieId: participations.categorieId,
      numero: participations.ordreAffichage,
      noteJurySur20: participations.noteJurySur20,
      prenom: candidates.prenom,
      nom: candidates.nom,
    })
    .from(participations)
    .innerJoin(candidates, eq(candidates.id, participations.candidateId))
    .where(eq(participations.editionId, editionId))
    .orderBy(asc(participations.ordreAffichage));

  const ids = finalistes.map((f) => f.participationId);

  // Le constructeur de requêtes plutôt que du SQL brut : passer un tableau
  // JavaScript à `any()` dans un gabarit produit une liste de paramètres,
  // pas un tableau PostgreSQL.
  const comptages =
    ids.length > 0
      ? await db
          .select({
            participationId: votes.participationId,
            n: count(),
            premier: min(votes.creeLe),
          })
          .from(votes)
          // `etat = 'valide'` est décisif : une voix invalidée reste en base,
          // marquée et motivée, mais elle ne compte pas dans le classement.
          .where(and(inArray(votes.participationId, ids), eq(votes.etat, 'valide')))
          .groupBy(votes.participationId)
      : [];

  return { edition, lesCategories, finalistes, comptages };
}

/** Classement par catégorie, tel qu'il serait publié. Ne touche à rien. */
export async function calculerClassements(editionId: string): Promise<ClassementCategorie[]> {
  const d = await donneesEdition(editionId);
  if (!d) return [];

  const parts = {
    public: Number(d.edition.partPublic),
    jury: Number(d.edition.partJury),
  };

  const votesPar = new Map(
    d.comptages.map((c) => [
      c.participationId,
      { n: Number(c.n), premier: c.premier ? new Date(c.premier) : null },
    ]),
  );

  return d.lesCategories.map((categorie) => {
    const dedans = d.finalistes.filter((f) => f.categorieId === categorie.id);

    const classees = classerCategorie(
      dedans.map((f) => ({
        participationId: f.participationId,
        votes: votesPar.get(f.participationId)?.n ?? 0,
        noteJurySur20: f.noteJurySur20 === null ? null : Number(f.noteJurySur20),
        premierVoteLe: votesPar.get(f.participationId)?.premier ?? null,
      })),
      parts,
    );

    const lignes: LigneResultat[] = classees.map((l) => {
      const f = dedans.find((x) => x.participationId === l.participationId)!;
      return { ...l, prenom: f.prenom, nom: f.nom, numero: f.numero };
    });

    return { categorieId: categorie.id, categorie: categorie.nom, lignes };
  });
}

/** Classement du prix 100 % public, toutes catégories confondues. */
export async function classementPublic(editionId: string) {
  const d = await donneesEdition(editionId);
  if (!d) return [];

  const votesPar = new Map(d.comptages.map((c) => [c.participationId, Number(c.n)]));

  const lignes = classerVotePublic(
    d.finalistes.map((f) => ({
      participationId: f.participationId,
      votes: votesPar.get(f.participationId) ?? 0,
      noteJurySur20: null,
      premierVoteLe: null,
    })),
  );

  return lignes.map((l) => {
    const f = d.finalistes.find((x) => x.participationId === l.participationId)!;
    return { ...l, prenom: f.prenom, nom: f.nom, numero: f.numero };
  });
}

export type Prerequis = { cle: string; libelle: string; satisfait: boolean; detail: string };

/** Ce qui doit être vrai avant de proclamer.
 *
 *  Les trois conditions sont bloquantes. Proclamer est définitif : on ne
 *  rattrape pas une note oubliée après coup, et un prix sans lauréate
 *  déterminée ne se publie pas. */
export async function prerequis(editionId: string): Promise<Prerequis[]> {
  const d = await donneesEdition(editionId);
  if (!d) return [];

  const statut = statutEdition(d.edition, new Date());
  const sansNote = d.finalistes.filter((f) => f.noteJurySur20 === null).length;
  const publiables = d.finalistes.length > 0;

  const lesPrix = await db.select().from(prix).where(eq(prix.editionId, editionId));
  const classements = await calculerClassements(editionId);
  const public100 = await classementPublic(editionId);

  const prixSansLaureate = lesPrix.filter(
    (p) => laureatesDuPrix(p, classements, public100).length === 0,
  );

  return [
    {
      cle: 'votes',
      libelle: 'Les votes sont fermés',
      satisfait: statut !== 'votes_ouverts',
      detail:
        statut === 'votes_ouverts'
          ? 'Fermez les votes depuis l’onglet Votes avant de proclamer.'
          : 'Les compteurs ne bougent plus.',
    },
    {
      cle: 'notes',
      libelle: 'Chaque finaliste a une note du jury',
      satisfait: publiables && sansNote === 0,
      detail: !publiables
        ? 'Aucune finaliste : il n’y a rien à classer.'
        : sansNote === 0
          ? 'Les notes sont toutes saisies.'
          : `${sansNote} finaliste(s) sans note : leur composante jury vaudrait 0.`,
    },
    {
      cle: 'prix',
      libelle: 'Chaque prix a une lauréate déterminée',
      satisfait: lesPrix.length > 0 && prixSansLaureate.length === 0,
      detail:
        lesPrix.length === 0
          ? 'Aucun prix défini : ajoutez-en au moins un.'
          : prixSansLaureate.length === 0
            ? 'Tous les prix trouvent leur lauréate.'
            : `À compléter : ${prixSansLaureate.map((p) => p.nom).join(', ')}.`,
    },
  ];
}

type PrixLigne = typeof prix.$inferSelect;

/** Qui reçoit ce prix, selon son mode.
 *
 *  Trois modes, et trois seulement :
 *   - `score_global` : la ou les premières de **sa** catégorie au classement
 *     final. Sans catégorie rattachée, le prix ne désigne personne — c'est un
 *     réglage incomplet, pas un classement toutes catégories.
 *   - `vote_public_seul` : celles qui ont le plus de voix, toutes catégories
 *     confondues.
 *   - `decision_organisateur` : la finaliste choisie à la main. */
export function laureatesDuPrix(
  p: PrixLigne,
  classements: ClassementCategorie[],
  public100: LigneResultat[],
): LigneResultat[] {
  if (p.modeAttribution === 'vote_public_seul') {
    return public100.slice(0, p.nbLaureates);
  }

  if (p.modeAttribution === 'score_global') {
    if (!p.categorieId) return [];
    const categorie = classements.find((c) => c.categorieId === p.categorieId);
    return (categorie?.lignes ?? []).slice(0, p.nbLaureates);
  }

  if (!p.laureateChoisieId) return [];
  const choisie = classements
    .flatMap((c) => c.lignes)
    .find((l) => l.participationId === p.laureateChoisieId);
  return choisie ? [choisie] : [];
}

/** Les prix d'une édition avec leur lauréate pressentie, pour l'écran. */
export async function prixAvecLaureates(editionId: string) {
  const [lesPrix, classements, public100] = await Promise.all([
    db
      .select()
      .from(prix)
      .where(eq(prix.editionId, editionId))
      .orderBy(asc(prix.ordre), asc(prix.nom)),
    calculerClassements(editionId),
    classementPublic(editionId),
  ]);

  return lesPrix.map((p) => ({
    prix: p,
    categorie: classements.find((c) => c.categorieId === p.categorieId)?.categorie ?? null,
    laureates: laureatesDuPrix(p, classements, public100),
  }));
}

export type ResultatPublication =
  { ok: true; ecrits: number; hashRacine: string | null } | { ok: false; message: string };

/** Fige les résultats et les proclame.
 *
 *  La racine du journal d'audit est enregistrée avec les résultats : c'est une
 *  preuve d'intégrité publiable — elle dit « voici l'état du journal au moment
 *  où nous avons gelé ces chiffres ». */
export async function publierResultats(
  editionId: string,
  utilisateurId: string,
  confirmation: string,
): Promise<ResultatPublication> {
  if (confirmation.trim().toUpperCase() !== 'PUBLIER') {
    return { ok: false, message: 'Saisissez PUBLIER pour proclamer les résultats.' };
  }

  const [edition] = await db.select().from(editions).where(eq(editions.id, editionId)).limit(1);
  if (!edition) return { ok: false, message: 'Édition introuvable.' };
  if (edition.resultatsPubliesLe) {
    return { ok: false, message: 'Les résultats de cette édition sont déjà proclamés.' };
  }

  const manques = (await prerequis(editionId)).filter((p) => !p.satisfait);
  if (manques.length > 0) {
    return {
      ok: false,
      message: `Avant de proclamer : ${manques.map((m) => m.libelle.toLowerCase()).join(' ; ')}.`,
    };
  }

  const classements = await calculerClassements(editionId);
  const public100 = await classementPublic(editionId);
  const lesPrix = await db.select().from(prix).where(eq(prix.editionId, editionId));

  const [racine] = await db.execute<{ hash: string }>(
    raw`select hash from journal_audit order by id desc limit 1`,
  );
  const hashRacine = racine?.hash ?? null;
  const maintenant = new Date();

  // On repart d'une table propre : une édition ne se proclame qu'une fois,
  // mais un essai interrompu ne doit pas laisser de lignes orphelines.
  await db.delete(resultats).where(eq(resultats.editionId, editionId));

  let ecrits = 0;
  try {
    for (const p of lesPrix) {
      for (const g of laureatesDuPrix(p, classements, public100)) {
        await db.insert(resultats).values({
          editionId,
          prixId: p.id,
          participationId: g.participationId,
          rang: g.rang,
          // `score_public` et `score_jury` sont les deux composantes déjà
          // pondérées, sur 20. `score_ca` reste nul : le chiffre d'affaires ne
          // pèse plus. Les éditions déjà proclamées gardent le leur.
          scorePublic: g.pointsPublic.toFixed(5),
          scoreJury: g.pointsJury.toFixed(5),
          scoreFinal: g.scoreFinal.toFixed(5),
          votesComptes: g.votes,
          noteMoyenne: g.noteJurySur20 === null ? null : g.noteJurySur20.toFixed(3),
          calculeLe: maintenant,
          publieLe: maintenant,
          calculePar: utilisateurId,
          hashJournalALaCloture: hashRacine,
        });
        ecrits++;
      }
    }
  } catch (e) {
    // Une proclamation qui échoue sans rien dire est le pire des cas : c'est
    // le soir de la cérémonie, et l'écran reste blanc. On remet la table dans
    // l'état où on l'a trouvée et on nomme la cause.
    await db.delete(resultats).where(eq(resultats.editionId, editionId));
    return {
      ok: false,
      message: `Les résultats n'ont pas pu être figés : ${detailSql(e)}. Rien n'a été publié.`,
    };
  }

  await db
    .update(editions)
    .set({ resultatsPubliesLe: maintenant })
    .where(eq(editions.id, editionId));

  await db.execute(
    raw`select audit_append('admin'::acteur_audit, ${utilisateurId}, 'resultats.publies',
                            'edition', ${editionId},
                            ${JSON.stringify({ laureates: ecrits, racine: hashRacine })}::jsonb)`,
  );

  return { ok: true, ecrits, hashRacine };
}
