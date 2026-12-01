import { eq, sql as raw } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { db } from '@/db/client';
import { categories, editions, reglesDeVote } from '@/db/schema';
import { aLeDroit, sessionAdmin } from '@/modules/admin/auth';
import { invaliderEdition } from '@/modules/admin/invalidation';

/** Mise en ligne ou retrait d'une édition.
 *
 *  C'est l'interrupteur qui fait basculer le site public : tant qu'aucune
 *  édition en préparation n'est en ligne, le site reste « sans compétition » et
 *  montre les archives. Mettre en ligne est réversible, mais retirer une
 *  édition de la vue du public ne se fait pas d'un clic distrait : le mot
 *  RETIRER est exigé, comme pour les autres actions qui enlèvent quelque chose
 *  au public. */
export async function POST(requete: Request) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');
  if (!aLeDroit(session.role, 'configurerEdition')) redirect('/admin/competition/editions?e=droit');

  const f = await requete.formData();
  const editionId = String(f.get('editionId') ?? '');
  const enLigne = String(f.get('enLigne') ?? '') === 'oui';
  const confirmation = String(f.get('confirmation') ?? '').trim().toUpperCase();
  const retour = `/admin/competition/editions?edition=${editionId}`;

  const [edition] = await db.select().from(editions).where(eq(editions.id, editionId)).limit(1);
  if (!edition) redirect('/admin/competition/editions?e=edition');

  // Déjà dans l'état demandé : rien à faire, rien à tracer.
  if (edition.estPubliee === enLigne) redirect(retour);

  if (enLigne) {
    // Une édition sans catégorie ni règles de vote n'est pas affichable : le
    // site public ferait des pages vides. On le dit plutôt que de le laisser
    // arriver.
    const [categorie] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.editionId, editionId))
      .limit(1);
    const [regles] = await db
      .select({ editionId: reglesDeVote.editionId })
      .from(reglesDeVote)
      .where(eq(reglesDeVote.editionId, editionId))
      .limit(1);

    if (!categorie || !regles) {
      redirect(
        `${retour}&e=${encodeURIComponent(
          'Édition incomplète : il lui manque ses catégories ou ses règles de vote. Elle n’est pas mise en ligne.',
        )}`,
      );
    }
  } else if (confirmation !== 'RETIRER') {
    redirect(
      `${retour}&e=${encodeURIComponent(
        'Édition inchangée : le mot RETIRER n’a pas été saisi correctement.',
      )}`,
    );
  }

  await db.update(editions).set({ estPubliee: enLigne, majLe: new Date() }).where(eq(editions.id, editionId));

  await db.execute(
    raw`select audit_append('admin'::acteur_audit, ${session.utilisateurId},
                            ${enLigne ? 'edition.mise_en_ligne' : 'edition.retiree'},
                            'edition', ${editionId},
                            ${JSON.stringify({ annee: edition.annee })}::jsonb)`,
  );

  invaliderEdition();
  redirect(`${retour}&ok=${enLigne ? 'publiee' : 'retiree'}`);
}
