import { and, desc, eq, ne } from 'drizzle-orm';
import { unstable_cache } from 'next/cache';
import { env } from '@/lib/env';
import { db } from '@/db/client';
import { editions, reglesDeVote } from '@/db/schema';

/** L'édition affichée par le site public : la plus récente qui soit publiée.
 *  Tout l'affichage en découle — la phase pilote l'accueil, l'en-tête et la
 *  fiche candidate (brief §4). Mise en cache et invalidée par la balise
 *  `edition` dès qu'une écriture du back-office la modifie. */
export type EditionCourante = {
  id: string;
  annee: number;
  libelle: string;
  slug: string;
  regionHonneur: string | null;
  phase: (typeof editions.$inferSelect)['phaseCourante'];
  votesOuverts: boolean;
  /** En ISO : le cache sérialise en JSON. */
  ouverture: string | null;
  fermeture: string | null;
  poids: { public: number; jury: number; ca: number };
};

async function lire(): Promise<EditionCourante | null> {
  const [ligne] = await db
    .select({ edition: editions, regles: reglesDeVote })
    .from(editions)
    .leftJoin(reglesDeVote, eq(reglesDeVote.editionId, editions.id))
    .where(and(eq(editions.estPubliee, true), ne(editions.phaseCourante, 'archivee')))
    .orderBy(desc(editions.annee))
    .limit(1);

  if (!ligne) return null;
  const e = ligne.edition;

  return {
    id: e.id,
    annee: e.annee,
    libelle: e.libelle,
    slug: e.slug,
    regionHonneur: e.regionHonneur,
    phase: e.phaseCourante,
    votesOuverts: e.phaseCourante === 'votes_ouverts',
    ouverture: ligne.regles?.ouverture?.toISOString() ?? null,
    fermeture: ligne.regles?.fermeture?.toISOString() ?? null,
    poids: {
      public: Number(e.poidsPublic),
      jury: Number(e.poidsJury),
      ca: Number(e.poidsCa),
    },
  };
}

export const getEditionCourante = unstable_cache(lire, ['edition-courante'], {
  tags: ['edition'],
  revalidate: env.CACHE_TTL,
});
