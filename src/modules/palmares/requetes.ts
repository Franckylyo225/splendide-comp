import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { unstable_cache } from 'next/cache';
import { env } from '@/lib/env';
import { db } from '@/db/client';
import { statutEdition } from '@/modules/edition/statut';
import {
  candidates,
  categories,
  consentements,
  editions,
  participations,
  prix,
  resultats,
} from '@/db/schema';

export type LigneePalmares = {
  prixId: string;
  prix: string;
  montantFcfa: number | null;
  rang: number;
  prenom: string;
  nom: string;
  slug: string;
  activite: string | null;
  numero: number;
  categorie: string | null;
  photoUrl: string | null;
  /** Nuls quand la lauréate n'a pas consenti à leur publication. */
  niveauEtudes: string | null;
  caRetenu: number | null;
};

async function lire(annee: number) {
  const [edition] = await db
    .select()
    .from(editions)
    .where(and(eq(editions.annee, annee), eq(editions.estPubliee, true)))
    .limit(1);
  if (!edition) return null;

  const lignes = await db
    .select({
      prixId: prix.id,
      prixNom: prix.nom,
      montant: prix.montantFcfa,
      rang: resultats.rang,
      caRetenu: resultats.caRetenu,
      publieLe: resultats.publieLe,
      prenom: candidates.prenom,
      nom: candidates.nom,
      slug: candidates.slug,
      activite: candidates.activite,
      numero: participations.ordreAffichage,
      niveauEtudes: participations.niveauEtudes,
      participationId: participations.id,
      categorie: categories.nom,
      ordre: prix.ordre,
      // La photo déposée pour cette édition prime sur celle de la fiche
      // candidate, comme sur la liste des finalistes (`modules/candidates`).
      photoParticipation: participations.photoUrl,
      photoCandidate: candidates.photoUrl,
    })
    .from(resultats)
    .innerJoin(prix, eq(prix.id, resultats.prixId))
    .innerJoin(participations, eq(participations.id, resultats.participationId))
    .innerJoin(candidates, eq(candidates.id, participations.candidateId))
    .leftJoin(categories, eq(categories.id, participations.categorieId))
    .where(eq(resultats.editionId, edition.id))
    .orderBy(asc(prix.ordre), asc(resultats.rang));

  // Les consentements commandent l'affichage du niveau d'études et du chiffre
  // d'affaires : un refus masque le champ, sans texte de remplacement.
  const ids = [...new Set(lignes.map((l) => l.participationId))];
  const parParticipation = new Map<string, Record<string, boolean>>();
  if (ids.length > 0) {
    for (const c of await db
      .select()
      .from(consentements)
      .where(inArray(consentements.participationId, ids))) {
      const courant = parParticipation.get(c.participationId) ?? {};
      courant[c.type] = c.accorde;
      parParticipation.set(c.participationId, courant);
    }
  }

  const palmares: LigneePalmares[] = lignes
    .filter((l) => l.publieLe !== null)
    .map((l) => {
      const c = parParticipation.get(l.participationId) ?? {};
      return {
        prixId: l.prixId,
        prix: l.prixNom,
        montantFcfa: l.montant,
        rang: l.rang,
        prenom: l.prenom,
        nom: l.nom,
        slug: l.slug,
        activite: l.activite,
        numero: l.numero,
        categorie: l.categorie,
        photoUrl: l.photoParticipation ?? l.photoCandidate,
        niveauEtudes: c.niveau_etudes ? l.niveauEtudes : null,
        caRetenu: c.chiffre_affaires ? l.caRetenu : null,
      };
    });

  return {
    edition: {
      annee: edition.annee,
      libelle: edition.libelle,
      /** Déduit des dates, pas stocké : voir `modules/edition/statut.ts`. */
      statut: statutEdition(edition, new Date()),
      dateCeremonie: edition.dateCeremonie,
      resultatsPublies: edition.resultatsPubliesLe !== null,
    },
    palmares,
  };
}

export const palmaresDeLAnnee = (annee: number) =>
  unstable_cache(() => lire(annee), ['palmares', String(annee)], {
    tags: ['resultats', 'edition'],
    revalidate: env.CACHE_TTL,
  })();

/** Éditions publiées, de la plus récente à la plus ancienne. */
export const editionsPubliees = unstable_cache(
  async () =>
    db
      .select({
        annee: editions.annee,
        libelle: editions.libelle,
        description: editions.description,
        resultatsPublies: editions.resultatsPubliesLe,
      })
      .from(editions)
      .where(eq(editions.estPubliee, true))
      .orderBy(desc(editions.annee)),
  ['editions-publiees'],
  { tags: ['edition'], revalidate: env.CACHE_TTL },
);
