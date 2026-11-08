import { and, asc, count, eq, inArray, min, sql as raw } from 'drizzle-orm';
import { db } from '@/db/client';
import {
  candidates,
  categories,
  criteresJury,
  editions,
  jures,
  notes,
  participations,
  prix,
  resultats,
  votes,
} from '@/db/schema';
import { classerCategorie, classerVotePublic, ecartType, noteJurySur1, type LigneClassement } from './score';

/** Prépare les données, appelle le calcul pur, et fige le résultat.
 *  Rien n'est écrit tant que l'administration n'a pas publié : l'écran de
 *  contrôle montre d'abord ce que donnerait la publication. */

export type LigneResultat = LigneClassement & {
  prenom: string;
  nom: string;
  numero: number;
  caFcfa: number | null;
  nbJures: number;
  ecartTypeJury: number;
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

  const finalistes = await db
    .select({
      participationId: participations.id,
      categorieId: participations.categorieId,
      numero: participations.ordreAffichage,
      caFcfa: participations.caCompetitionFcfa,
      prenom: candidates.prenom,
      nom: candidates.nom,
    })
    .from(participations)
    .innerJoin(candidates, eq(candidates.id, participations.candidateId))
    .where(and(eq(participations.editionId, editionId), eq(participations.statut, 'finaliste')))
    .orderBy(asc(participations.ordreAffichage));

  const ids = finalistes.map((f) => f.participationId);

  const criteres = await db
    .select({ id: criteresJury.id, poids: criteresJury.poids, noteMax: criteresJury.noteMax })
    .from(criteresJury)
    .where(eq(criteresJury.editionId, editionId));

  const lesNotes =
    ids.length > 0
      ? await db
          .select({
            participationId: notes.participationId,
            jureId: notes.jureId,
            critereId: notes.critereId,
            valeur: notes.valeur,
          })
          .from(notes)
          .innerJoin(jures, eq(jures.id, notes.jureId))
          .where(
            and(
              inArray(notes.participationId, ids),
              inArray(notes.etat, ['validee', 'verrouillee']),
            ),
          )
      : [];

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
          .where(and(inArray(votes.participationId, ids), eq(votes.etat, 'valide')))
          .groupBy(votes.participationId)
      : [];

  return { edition, lesCategories, finalistes, criteres, lesNotes, comptages };
}

/** Classement par catégorie, tel qu'il serait publié. Ne touche à rien. */
export async function calculerClassements(editionId: string): Promise<ClassementCategorie[]> {
  const d = await donneesEdition(editionId);
  if (!d) return [];

  const poids = {
    public: Number(d.edition.poidsPublic),
    jury: Number(d.edition.poidsJury),
    ca: Number(d.edition.poidsCa),
  };

  const votesPar = new Map(
    d.comptages.map((c) => [
      c.participationId,
      { n: Number(c.n), premier: c.premier ? new Date(c.premier) : null },
    ]),
  );

  return d.lesCategories.map((categorie) => {
    const dedans = d.finalistes.filter((f) => f.categorieId === categorie.id);

    const entrees = dedans.map((f) => {
      const sesNotes = d.lesNotes
        .filter((n) => n.participationId === f.participationId)
        .map((n) => ({ jureId: n.jureId, critereId: n.critereId, valeur: Number(n.valeur) }));
      return {
        participationId: f.participationId,
        votes: votesPar.get(f.participationId)?.n ?? 0,
        jurySur1: noteJurySur1(sesNotes, d.criteres),
        caFcfa: f.caFcfa,
        premierVoteLe: votesPar.get(f.participationId)?.premier ?? null,
      };
    });

    const classees = classerCategorie(entrees, poids);

    const lignes: LigneResultat[] = classees.map((l) => {
      const f = dedans.find((x) => x.participationId === l.participationId)!;
      const sesNotes = d.lesNotes.filter((n) => n.participationId === l.participationId);
      const parJure = new Map<string, number>();
      for (const n of sesNotes) {
        const critere = d.criteres.find((c) => c.id === n.critereId);
        if (!critere) continue;
        parJure.set(n.jureId, (parJure.get(n.jureId) ?? 0) + Number(n.valeur) * critere.poids);
      }
      return {
        ...l,
        prenom: f.prenom,
        nom: f.nom,
        numero: f.numero,
        caFcfa: f.caFcfa,
        nbJures: parJure.size,
        ecartTypeJury: ecartType([...parJure.values()]),
      };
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
      jurySur1: null,
      caFcfa: null,
      premierVoteLe: null,
    })),
  );

  return lignes.map((l) => {
    const f = d.finalistes.find((x) => x.participationId === l.participationId)!;
    return { ...l, prenom: f.prenom, nom: f.nom, numero: f.numero };
  });
}

/** Ce qui doit être vrai avant de publier. */
export async function prerequis(editionId: string) {
  const d = await donneesEdition(editionId);
  if (!d) return [];

  const sansCa = d.finalistes.filter((f) => f.caFcfa === null).length;
  const juresOuverts = await db
    .select({ id: jures.id })
    .from(jures)
    .where(and(eq(jures.editionId, editionId), raw`${jures.notationClotureeLe} is null`));

  return [
    {
      cle: 'votes',
      libelle: 'Les votes sont fermés',
      satisfait: d.edition.phaseCourante !== 'votes_ouverts',
      detail:
        d.edition.phaseCourante === 'votes_ouverts'
          ? 'Fermez les votes depuis le tableau de bord avant de publier.'
          : 'Les compteurs ne bougent plus.',
    },
    {
      cle: 'jury',
      libelle: 'La notation du jury est close',
      satisfait: juresOuverts.length === 0,
      detail:
        juresOuverts.length === 0
          ? 'Toutes les notes sont verrouillées.'
          : `${juresOuverts.length} juré(s) peuvent encore modifier leurs notes.`,
    },
    {
      cle: 'ca',
      libelle: 'Le chiffre d’affaires est saisi pour chaque finaliste',
      satisfait: sansCa === 0,
      detail:
        sansCa === 0
          ? 'Toutes les finalistes ont un chiffre d’affaires.'
          : `${sansCa} finaliste(s) sans chiffre d’affaires : leur composante vaudra 0.`,
    },
  ];
}

/** Fige les résultats et les publie. Les valeurs écrites ne bougent plus :
 *  la page publique les lit, elle ne recalcule jamais (brief §6.6). */
export async function publierResultats(editionId: string, utilisateurId: string) {
  const [edition] = await db.select().from(editions).where(eq(editions.id, editionId)).limit(1);
  if (!edition) return { ok: false as const, message: 'Édition introuvable.' };

  const classements = await calculerClassements(editionId);
  const public100 = await classementPublic(editionId);
  const lesPrix = await db.select().from(prix).where(eq(prix.editionId, editionId));

  const [racine] = await db.execute<{ hash: string }>(
    raw`select hash from journal_audit order by id desc limit 1`,
  );
  const hashRacine = racine?.hash ?? null;
  const maintenant = new Date();

  // On repart d'une table propre : republier remplace, et la trace de
  // l'opération reste au journal.
  await db.delete(resultats).where(eq(resultats.editionId, editionId));

  let ecrits = 0;
  for (const p of lesPrix) {
    const gagnantes =
      p.modeAttribution === 'vote_public_seul'
        ? public100.slice(0, p.nbLaureates)
        : p.modeAttribution === 'score_global'
          ? (classements.find((c) => c.categorieId === p.categorieId)?.lignes ?? []).slice(
              0,
              p.nbLaureates,
            )
          : [];

    for (const g of gagnantes) {
      const detail = classements
        .flatMap((c) => c.lignes)
        .find((l) => l.participationId === g.participationId);

      await db.insert(resultats).values({
        editionId,
        prixId: p.id,
        participationId: g.participationId,
        rang: g.rang,
        scorePublic: String(g.scorePublic.toFixed(5)),
        scoreJury: String(g.scoreJury.toFixed(5)),
        scoreCa: String(g.scoreCa.toFixed(5)),
        scoreFinal: String(g.scoreFinal.toFixed(5)),
        votesComptes: g.votes,
        noteMoyenne: detail ? String((detail.scoreJury * 20).toFixed(3)) : null,
        caRetenu: detail?.caFcfa ?? null,
        calculeLe: maintenant,
        publieLe: maintenant,
        calculePar: utilisateurId,
        hashJournalALaCloture: hashRacine,
      });
      ecrits++;
    }
  }

  await db
    .update(editions)
    .set({ phaseCourante: 'resultats', resultatsPubliesLe: maintenant })
    .where(eq(editions.id, editionId));

  await db.execute(
    raw`select audit_append('admin'::acteur_audit, ${utilisateurId}, 'resultats.publies',
                            'edition', ${editionId},
                            ${JSON.stringify({ laureates: ecrits, racine: hashRacine })}::jsonb)`,
  );

  return { ok: true as const, ecrits, hashRacine };
}
