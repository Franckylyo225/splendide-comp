import { and, asc, eq } from 'drizzle-orm';
import { unstable_cache } from 'next/cache';
import { env } from '@/lib/env';
import { db } from '@/db/client';
import { partenaires, partenairesEdition } from '@/db/schema';

/** Partenaires institutionnels d'une édition, pour le pied de page.
 *  Aucun enregistré → le bloc disparaît, il ne reste pas de cadre vide. */
export const partenairesInstitutionnels = unstable_cache(
  async (editionId: string) =>
    db
      .select({ id: partenaires.id, nom: partenaires.nom, logoUrl: partenaires.logoUrl })
      .from(partenairesEdition)
      .innerJoin(partenaires, eq(partenaires.id, partenairesEdition.partenaireId))
      .where(
        and(eq(partenairesEdition.editionId, editionId), eq(partenaires.type, 'institutionnel')),
      )
      .orderBy(asc(partenairesEdition.ordre), asc(partenaires.nom)),
  ['partenaires-institutionnels'],
  { tags: ['edition', 'partenaires'], revalidate: env.CACHE_TTL },
);
