import { desc, eq } from 'drizzle-orm';
import { unstable_cache } from 'next/cache';
import { env } from '@/lib/env';
import { db } from '@/db/client';
import { editions } from '@/db/schema';
import { statutEdition, type StatutEdition } from './statut';

/** L'édition affichée par le site public : la plus récente qui soit publiée.
 *  Tout l'affichage en découle — l'accueil, l'en-tête et la fiche candidate.
 *  Mise en cache et invalidée par la balise `edition` dès qu'une écriture du
 *  back-office la modifie. */
export type EditionCourante = {
  id: string;
  annee: number;
  libelle: string;
  slug: string;
  description: string | null;
  /** Déduit des dates, pas stocké : voir `statut.ts`. */
  statut: StatutEdition;
  votesOuverts: boolean;
  /** En ISO : le cache sérialise en JSON, une Date n'y survit pas. */
  ouverture: string | null;
  fermeture: string | null;
  parts: { public: number; jury: number };
};

async function lire(): Promise<EditionCourante | null> {
  // Les éditions proclamées restent au palmarès mais ne pilotent plus
  // l'affichage : on prend la plus récente publiée, et le statut déduit dit
  // ensuite ce qu'il faut montrer.
  const [e] = await db
    .select()
    .from(editions)
    .where(eq(editions.estPubliee, true))
    .orderBy(desc(editions.annee))
    .limit(1);

  if (!e) return null;

  const statut = statutEdition(e, new Date());

  return {
    id: e.id,
    annee: e.annee,
    libelle: e.libelle,
    slug: e.slug,
    description: e.description,
    statut,
    votesOuverts: statut === 'votes_ouverts',
    ouverture: e.ouvertureVotes?.toISOString() ?? null,
    fermeture: e.fermetureVotes?.toISOString() ?? null,
    parts: { public: Number(e.partPublic), jury: Number(e.partJury) },
  };
}

export const getEditionCourante = unstable_cache(lire, ['edition-courante'], {
  tags: ['edition'],
  revalidate: env.CACHE_TTL,
});
