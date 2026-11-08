import { and, asc, eq, inArray } from 'drizzle-orm';
import { unstable_cache } from 'next/cache';
import { env } from '@/lib/env';
import { db } from '@/db/client';
import {
  candidates,
  categories,
  consentements,
  editions,
  participations,
  reglesDeVote,
  zones,
} from '@/db/schema';

export type FicheCandidate = {
  participationId: string;
  candidateId: string;
  prenom: string;
  nom: string;
  slug: string;
  numero: number;
  activite: string | null;
  presentation: string | null;
  photoUrl: string | null;
  videoRef: string | null;
  videoVignetteUrl: string | null;
  niveauEtudes: string | null;
  caCompetitionFcfa: number | null;
  statut: string;
  publiee: boolean;
  categorie: { id: string; code: string; nom: string };
  zone: { id: string; nom: string } | null;
  edition: {
    id: string;
    annee: number;
    phase: string;
    /** En ISO : `unstable_cache` sérialise en JSON, une Date n'y survit pas. */
    ouverture: string | null;
    fermeture: string | null;
    /** Faux pendant la recette : le numéro suffit, aucun code n'est envoyé. */
    exigeOtp: boolean;
  };
  consentements: Record<string, boolean>;
};

/** Les consentements commandent l'affichage : un refus masque le champ, il ne le
 *  remplace jamais par un texte de substitution (brief §14.3). */
async function consentementsDe(participationIds: string[]) {
  if (participationIds.length === 0) return new Map<string, Record<string, boolean>>();
  const lignes = await db
    .select()
    .from(consentements)
    .where(inArray(consentements.participationId, participationIds));

  const parParticipation = new Map<string, Record<string, boolean>>();
  for (const l of lignes) {
    const courant = parParticipation.get(l.participationId) ?? {};
    courant[l.type] = l.accorde;
    parParticipation.set(l.participationId, courant);
  }
  return parParticipation;
}

async function lireFiche(slug: string): Promise<FicheCandidate | null> {
  const [ligne] = await db
    .select({
      participation: participations,
      candidate: candidates,
      categorie: categories,
      zone: zones,
      edition: editions,
      regles: reglesDeVote,
    })
    .from(participations)
    .innerJoin(candidates, eq(candidates.id, participations.candidateId))
    .innerJoin(editions, eq(editions.id, participations.editionId))
    .leftJoin(categories, eq(categories.id, participations.categorieId))
    .leftJoin(zones, eq(zones.id, participations.zoneId))
    .leftJoin(reglesDeVote, eq(reglesDeVote.editionId, participations.editionId))
    .where(eq(candidates.slug, slug))
    .limit(1);

  if (!ligne || !ligne.categorie) return null;

  const accords = (await consentementsDe([ligne.participation.id])).get(ligne.participation.id) ?? {};

  return {
    participationId: ligne.participation.id,
    candidateId: ligne.candidate.id,
    prenom: ligne.candidate.prenom,
    nom: ligne.candidate.nom,
    slug: ligne.candidate.slug,
    numero: ligne.participation.ordreAffichage,
    activite: ligne.candidate.activite,
    presentation: ligne.participation.presentation ?? ligne.candidate.bioCourte,
    photoUrl: ligne.participation.photoUrl ?? ligne.candidate.photoUrl,
    videoRef: ligne.participation.videoRef,
    videoVignetteUrl: ligne.participation.videoVignetteUrl,
    niveauEtudes: accords.niveau_etudes ? ligne.participation.niveauEtudes : null,
    caCompetitionFcfa: accords.chiffre_affaires ? ligne.participation.caCompetitionFcfa : null,
    statut: ligne.participation.statut,
    publiee: ligne.participation.publieeLe !== null,
    categorie: {
      id: ligne.categorie.id,
      code: ligne.categorie.code,
      nom: ligne.categorie.nom,
    },
    zone: ligne.zone ? { id: ligne.zone.id, nom: ligne.zone.nom } : null,
    edition: {
      id: ligne.edition.id,
      annee: ligne.edition.annee,
      phase: ligne.edition.phaseCourante,
      ouverture: ligne.regles?.ouverture?.toISOString() ?? null,
      fermeture: ligne.regles?.fermeture?.toISOString() ?? null,
      exigeOtp: ligne.regles?.exigeOtp ?? true,
    },
    consentements: accords,
  };
}

/** Fiche d'une candidate. Mise en cache et balisée par son slug : la page reste
 *  servie depuis le cache pendant le pic de partage. */
export const ficheParSlug = (slug: string) =>
  unstable_cache(() => lireFiche(slug), ['fiche', slug], {
    tags: ['edition', `candidate:${slug}`],
    revalidate: env.CACHE_TTL,
  })();

export type CarteFinaliste = {
  participationId: string;
  slug: string;
  prenom: string;
  nom: string;
  numero: number;
  activite: string | null;
  photoUrl: string | null;
  categorie: { id: string; code: string; nom: string };
  zone: { id: string; nom: string } | null;
};

async function lireFinalistes(editionId: string): Promise<CarteFinaliste[]> {
  const lignes = await db
    .select({
      participation: participations,
      candidate: candidates,
      categorie: categories,
      zone: zones,
    })
    .from(participations)
    .innerJoin(candidates, eq(candidates.id, participations.candidateId))
    .leftJoin(categories, eq(categories.id, participations.categorieId))
    .leftJoin(zones, eq(zones.id, participations.zoneId))
    .where(
      and(eq(participations.editionId, editionId), eq(participations.statut, 'finaliste')),
    )
    .orderBy(asc(participations.ordreAffichage));

  const accords = await consentementsDe(lignes.map((l) => l.participation.id));

  return lignes
    .filter(
      (l) =>
        l.categorie !== null &&
        l.participation.publieeLe !== null &&
        accords.get(l.participation.id)?.nom_photo === true,
    )
    .map((l) => ({
      participationId: l.participation.id,
      slug: l.candidate.slug,
      prenom: l.candidate.prenom,
      nom: l.candidate.nom,
      numero: l.participation.ordreAffichage,
      activite: l.candidate.activite,
      photoUrl: l.participation.photoUrl ?? l.candidate.photoUrl,
      categorie: { id: l.categorie!.id, code: l.categorie!.code, nom: l.categorie!.nom },
      zone: l.zone ? { id: l.zone.id, nom: l.zone.nom } : null,
    }));
}

export const finalistesPubliees = (editionId: string) =>
  unstable_cache(() => lireFinalistes(editionId), ['finalistes', editionId], {
    tags: ['edition', 'finalistes'],
    revalidate: env.CACHE_TTL,
  })();

/** Zones et catégories d'une édition, pour les filtres de la liste. */
export const filtresEdition = (editionId: string) =>
  unstable_cache(
    async () => ({
      categories: await db
        .select({ id: categories.id, code: categories.code, nom: categories.nom })
        .from(categories)
        .where(eq(categories.editionId, editionId))
        .orderBy(asc(categories.ordre)),
      zones: await db
        .select({ id: zones.id, nom: zones.nom, slug: zones.slug })
        .from(zones)
        .where(eq(zones.editionId, editionId))
        .orderBy(asc(zones.ordre)),
    }),
    ['filtres', editionId],
    { tags: ['edition'], revalidate: env.CACHE_TTL },
  )();

/** Contexte attendu par les règles de vote, dates réhydratées. */
export function contexteEdition(fiche: FicheCandidate) {
  return {
    phase: fiche.edition.phase,
    ouverture: fiche.edition.ouverture ? new Date(fiche.edition.ouverture) : null,
    fermeture: fiche.edition.fermeture ? new Date(fiche.edition.fermeture) : null,
  };
}

/** Contexte attendu par les règles, côté participation. */
export function contexteParticipation(fiche: FicheCandidate) {
  return {
    statut: fiche.statut,
    publiee: fiche.publiee,
    consentementNomPhoto: fiche.consentements.nom_photo === true,
  };
}
