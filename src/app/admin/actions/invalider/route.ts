import { eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { db } from '@/db/client';
import { editions, votes } from '@/db/schema';
import { sessionAdmin } from '@/modules/admin/auth';
import { invaliderEdition } from '@/modules/admin/invalidation';
import { invaliderVotes } from '@/modules/admin/votes';

/** Invalider des voix, avec motif.
 *
 *  Un vote invalidé reste en base, marqué et motivé : c'est ce qui rend le
 *  résultat défendable si quelqu'un le conteste. Le compteur d'affichage
 *  suit, les voix ne sont jamais effacées. */
export async function POST(requete: Request) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');

  const formulaire = await requete.formData();
  const ids = formulaire.getAll('vote').map(String).filter(Boolean);
  const motif = String(formulaire.get('motif') ?? '');
  const commentaire = String(formulaire.get('commentaire') ?? '');

  // L'année vient du vote lui-même : la route n'a pas besoin de la connaître,
  // et l'écran de retour est celui de la bonne compétition.
  const [ligne] = ids.length
    ? await db
        .select({ annee: editions.annee })
        .from(votes)
        .innerJoin(editions, eq(editions.id, votes.editionId))
        .where(eq(votes.id, ids[0]))
        .limit(1)
    : [];
  const retour = ligne ? `/admin/competition/${ligne.annee}/votes` : '/admin';

  const resultat = await invaliderVotes({
    ids,
    motif,
    commentaire,
    utilisateurId: session.utilisateurId,
  });

  if (!resultat.ok) redirect(`${retour}?e=${encodeURIComponent(resultat.message)}`);

  invaliderEdition();
  redirect(
    `${retour}?ok=${encodeURIComponent(
      `${resultat.nombre} voix invalidée${resultat.nombre > 1 ? 's' : ''}.`,
    )}`,
  );
}
