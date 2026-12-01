import { asc, eq } from 'drizzle-orm';
import { unstable_cache } from 'next/cache';
import { env } from '@/lib/env';
import { db } from '@/db/client';
import { partenaires } from '@/db/schema';

/** La liste des partenaires est **unique** et partagée par tout le site : elle
 *  n'est plus rattachée à une édition. Le pied de page n'en montre que les
 *  institutionnels. Aucun enregistré → le bloc disparaît, pas de cadre vide. */
export const partenairesInstitutionnels = unstable_cache(
  async () =>
    db
      .select({ id: partenaires.id, nom: partenaires.nom, logoUrl: partenaires.logoUrl })
      .from(partenaires)
      .where(eq(partenaires.type, 'institutionnel'))
      .orderBy(asc(partenaires.ordre), asc(partenaires.nom)),
  ['partenaires-institutionnels'],
  { tags: ['partenaires'], revalidate: env.CACHE_TTL },
);
