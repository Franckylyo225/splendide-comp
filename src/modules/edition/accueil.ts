import { and, asc, desc, eq, isNotNull } from 'drizzle-orm';
import { unstable_cache } from 'next/cache';
import { env } from '@/lib/env';
import { db } from '@/db/client';
import {
  candidates,
  categories,
  contenus,
  editions,
  participations,
  partenaires,
  phases,
  prix,
  reglesDeVote,
  resultats,
} from '@/db/schema';
import type { Etape } from './etapes';
import type { TextePhase } from './modele';

/** Tout ce que l'accueil affiche, en une seule lecture mise en cache.
 *  L'accueil change de visage selon `editions.phase_courante` : les textes du
 *  bandeau viennent de `contenus` (type `texte_phase`), saisis en back-office,
 *  et non du code (brief §4). */

export type { TextePhase };

export type Chiffre = { valeur: string; libelle: string };

export type Laureate = {
  prix: string;
  montantFcfa: number | null;
  prenom: string;
  nom: string;
  slug: string;
  activite: string | null;
  numero: number;
  caRetenu: number | null;
};

async function lire() {
  const [courante] = await db
    .select({ edition: editions, regles: reglesDeVote })
    .from(editions)
    .leftJoin(reglesDeVote, eq(reglesDeVote.editionId, editions.id))
    .where(eq(editions.estPubliee, true))
    .orderBy(desc(editions.annee))
    .limit(1);

  if (!courante) return null;
  const e = courante.edition;

  // L'édition « vitrine » est celle dont le palmarès est publié : c'est elle qui
  // fournit les chiffres et les lauréates montrés sur l'accueil. En pleine
  // compétition, c'est l'édition précédente. Entre deux éditions — ou dès que
  // les résultats de l'année sont proclamés — c'est l'édition courante
  // elle-même. Sans cette distinction, un site qui n'a qu'une seule édition en
  // ligne n'afficherait aucun palmarès.
  const [vitrine] = await db
    .select({ id: editions.id, annee: editions.annee })
    .from(editions)
    .where(and(eq(editions.estPubliee, true), isNotNull(editions.resultatsPubliesLe)))
    .orderBy(desc(editions.annee))
    .limit(1);

  const [texte] = await db
    .select({ blocs: contenus.blocs })
    .from(contenus)
    .where(
      and(
        eq(contenus.type, 'texte_phase'),
        eq(contenus.editionId, e.id),
        eq(contenus.slug, e.phaseCourante),
      ),
    )
    .limit(1);

  const [faq] = await db
    .select({ blocs: contenus.blocs })
    .from(contenus)
    .where(and(eq(contenus.type, 'faq'), eq(contenus.editionId, e.id)))
    .limit(1);

  const chiffresVitrine = vitrine
    ? (
        await db
          .select({ blocs: contenus.blocs })
          .from(contenus)
          .where(
            and(
              eq(contenus.type, 'page'),
              eq(contenus.editionId, vitrine.id),
              eq(contenus.slug, 'chiffres'),
            ),
          )
          .limit(1)
      )[0]
    : undefined;

  const etapes = await db
    .select()
    .from(phases)
    .where(eq(phases.editionId, e.id))
    .orderBy(asc(phases.ordre));

  const lesPrix = await db
    .select({
      id: prix.id,
      nom: prix.nom,
      montantFcfa: prix.montantFcfa,
      modeAttribution: prix.modeAttribution,
      description: prix.description,
      categorieId: prix.categorieId,
      ordre: prix.ordre,
    })
    .from(prix)
    .where(eq(prix.editionId, e.id))
    .orderBy(asc(prix.ordre));

  const lesCategories = await db
    .select({ id: categories.id, code: categories.code, nom: categories.nom })
    .from(categories)
    .where(eq(categories.editionId, e.id))
    .orderBy(asc(categories.ordre));

  // La liste des partenaires est unique, la même pour toutes les éditions.
  const lesPartenaires = await db
    .select({
      id: partenaires.id,
      nom: partenaires.nom,
      logoUrl: partenaires.logoUrl,
      type: partenaires.type,
      roleAffiche: partenaires.roleAffiche,
    })
    .from(partenaires)
    .orderBy(asc(partenaires.ordre), asc(partenaires.nom));

  const laureates: Laureate[] = vitrine
    ? (
        await db
          .select({
            prixNom: prix.nom,
            montant: prix.montantFcfa,
            prenom: candidates.prenom,
            nom: candidates.nom,
            slug: candidates.slug,
            activite: candidates.activite,
            numero: participations.ordreAffichage,
            caRetenu: resultats.caRetenu,
            ordre: prix.ordre,
          })
          .from(resultats)
          .innerJoin(prix, eq(prix.id, resultats.prixId))
          .innerJoin(participations, eq(participations.id, resultats.participationId))
          .innerJoin(candidates, eq(candidates.id, participations.candidateId))
          .where(eq(resultats.editionId, vitrine.id))
          .orderBy(asc(prix.ordre))
      ).map((l) => ({
        prix: l.prixNom,
        montantFcfa: l.montant,
        prenom: l.prenom,
        nom: l.nom,
        slug: l.slug,
        activite: l.activite,
        numero: l.numero,
        caRetenu: l.caRetenu,
      }))
    : [];

  return {
    edition: {
      id: e.id,
      annee: e.annee,
      libelle: e.libelle,
      regionHonneur: e.regionHonneur,
      lieuCeremonie: e.lieuCeremonie,
      phase: e.phaseCourante,
      bandeauSecondaire: e.bandeauSecondaire as { titre?: string; lien?: string } | null,
      poids: {
        jury: Math.round(Number(e.poidsJury) * 100),
        public: Math.round(Number(e.poidsPublic) * 100),
        ca: Math.round(Number(e.poidsCa) * 100),
      },
      ouverture: courante.regles?.ouverture?.toISOString() ?? null,
      fermeture: courante.regles?.fermeture?.toISOString() ?? null,
    },
    vitrine: vitrine ? { annee: vitrine.annee, estCourante: vitrine.id === e.id } : null,
    texte: (texte?.blocs as TextePhase | undefined) ?? null,
    faq: ((faq?.blocs as { questions?: { q: string; r: string }[] } | undefined)?.questions) ?? [],
    chiffres: ((chiffresVitrine?.blocs as { chiffres?: Chiffre[] } | undefined)?.chiffres) ?? [],
    etapes: etapes.map(
      (p): Etape => ({
        code: p.code,
        nom: p.nom,
        description: p.description,
        dureeAffichee: p.dureeAffichee,
        dateDebut: p.dateDebut,
        dateFin: p.dateFin,
        estActive: p.estActive,
        ordre: p.ordre,
      }),
    ),
    prix: lesPrix,
    categories: lesCategories,
    partenaires: lesPartenaires,
    laureates,
  };
}

export type DonneesAccueil = NonNullable<Awaited<ReturnType<typeof lire>>>;

export const donneesAccueil = unstable_cache(lire, ['accueil'], {
  tags: ['edition', 'contenus', 'partenaires', 'resultats'],
  revalidate: env.CACHE_TTL,
});
