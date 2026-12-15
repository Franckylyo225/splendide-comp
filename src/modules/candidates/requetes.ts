import { asc, eq, inArray } from 'drizzle-orm';
import { unstable_cache } from 'next/cache';
import { env } from '@/lib/env';
import { db } from '@/db/client';
import {
  candidates,
  categories,
  compteursVotes,
  consentements,
  editions,
  participations,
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
  publiee: boolean;
  categorie: { id: string; code: string; nom: string };
  edition: {
    id: string;
    annee: number;
    estPubliee: boolean;
    /** En ISO : `unstable_cache` sérialise en JSON, une Date n'y survit pas. */
    ouverture: string | null;
    fermeture: string | null;
    resultatsPubliesLe: string | null;
    plafondVotesParIpJour: number;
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
      edition: editions,
    })
    .from(participations)
    .innerJoin(candidates, eq(candidates.id, participations.candidateId))
    .innerJoin(editions, eq(editions.id, participations.editionId))
    .leftJoin(categories, eq(categories.id, participations.categorieId))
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
    publiee: ligne.participation.publieeLe !== null,
    categorie: {
      id: ligne.categorie.id,
      code: ligne.categorie.code,
      nom: ligne.categorie.nom,
    },
    edition: {
      id: ligne.edition.id,
      annee: ligne.edition.annee,
      estPubliee: ligne.edition.estPubliee,
      ouverture: ligne.edition.ouvertureVotes?.toISOString() ?? null,
      fermeture: ligne.edition.fermetureVotes?.toISOString() ?? null,
      resultatsPubliesLe: ligne.edition.resultatsPubliesLe?.toISOString() ?? null,
      plafondVotesParIpJour: ligne.edition.plafondVotesParIpJour,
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
};

async function lireFinalistes(editionId: string): Promise<CarteFinaliste[]> {
  const lignes = await db
    .select({
      participation: participations,
      candidate: candidates,
      categorie: categories,
    })
    .from(participations)
    .innerJoin(candidates, eq(candidates.id, participations.candidateId))
    .leftJoin(categories, eq(categories.id, participations.categorieId))
    // Il n'y a plus de statut de candidate : être publiée, c'est être en lice.
    .where(eq(participations.editionId, editionId))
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
    }));
}

export const finalistesPubliees = (editionId: string) =>
  unstable_cache(() => lireFinalistes(editionId), ['finalistes', editionId], {
    tags: ['edition', 'finalistes'],
    revalidate: env.CACHE_TTL,
  })();

/** Les voix validées de l'édition, par participation.
 *
 *  Volontairement séparé de la liste des finalistes et de la fiche : les
 *  compteurs bougent à chaque vote, les finalistes presque jamais. Les mêler
 *  obligerait à choisir entre deux maux — soit invalider la liste à chaque
 *  voix, et le cache s'effondre en plein pic de partage, soit garder la liste
 *  et servir un compteur figé pendant toute la fenêtre de vote.
 *
 *  Avec son propre cache, le compteur accuse au plus `CACHE_TTL` de retard
 *  (60 s par défaut) et rien d'autre n'en pâtit. Ce retard est assumé : une
 *  votante qui recharge voit parfois son propre vote une minute plus tard, et
 *  c'est le prix d'une page servie sans toucher la base.
 *
 *  Une participation sans ligne de compteur n'a jamais reçu de voix : la
 *  lecture renvoie 0, elle ne disparaît pas. */
async function lireVoix(editionId: string): Promise<Record<string, number>> {
  const lignes = await db
    .select({
      participationId: compteursVotes.participationId,
      voix: compteursVotes.votesValides,
    })
    .from(compteursVotes)
    .innerJoin(participations, eq(participations.id, compteursVotes.participationId))
    .where(eq(participations.editionId, editionId));

  return Object.fromEntries(lignes.map((l) => [l.participationId, l.voix]));
}

export const voixDeLEdition = (editionId: string) =>
  unstable_cache(() => lireVoix(editionId), ['voix', editionId], {
    tags: ['edition', 'voix'],
    revalidate: env.CACHE_TTL,
  })();

/** Contexte attendu par les règles de vote, dates réhydratées.
 *  `unstable_cache` sérialise en JSON : ce qui ressort du cache est une chaîne
 *  ISO, jamais une `Date`. C'est ici qu'on la reconstruit. */
export function contexteEdition(fiche: FicheCandidate) {
  return {
    estPubliee: fiche.edition.estPubliee,
    ouvertureVotes: fiche.edition.ouverture ? new Date(fiche.edition.ouverture) : null,
    fermetureVotes: fiche.edition.fermeture ? new Date(fiche.edition.fermeture) : null,
    resultatsPubliesLe: fiche.edition.resultatsPubliesLe
      ? new Date(fiche.edition.resultatsPubliesLe)
      : null,
  };
}

/** Contexte attendu par les règles, côté participation. */
export function contexteParticipation(fiche: FicheCandidate) {
  return {
    publiee: fiche.publiee,
    consentementNomPhoto: fiche.consentements.nom_photo === true,
  };
}
