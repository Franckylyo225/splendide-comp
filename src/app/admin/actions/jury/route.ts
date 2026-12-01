import { and, eq, inArray, sql as raw } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { db } from '@/db/client';
import { jures, notes } from '@/db/schema';
import { aLeDroit, sessionAdmin } from '@/modules/admin/auth';
import { demanderLien } from '@/modules/jury/service';

/** Gestion des comptes du jury : affectations, relance, clôture de la notation. */
export async function POST(requete: Request) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');
  if (!aLeDroit(session.role, 'gererJury')) redirect('/admin/competition/jury?e=droit');

  const f = await requete.formData();
  const action = String(f.get('action') ?? '');

  if (action === 'relancer') {
    await demanderLien(String(f.get('email') ?? ''));
    redirect('/admin/competition/jury?ok=relance');
  }

  if (action === 'affecter') {
    const jureId = String(f.get('jureId') ?? '');
    const categories = f.getAll('categorie').map(String);
    await db
      .update(jures)
      .set({ categoriesAffectees: categories })
      .where(eq(jures.id, jureId));
    redirect('/admin/competition/jury?ok=affectation');
  }

  if (action === 'cloturer') {
    const editionId = String(f.get('editionId') ?? '');
    if (String(f.get('confirmation') ?? '').trim().toUpperCase() !== 'CLOTURER') {
      redirect('/admin/competition/jury?e=confirmation');
    }

    const concernes = await db
      .select({ id: jures.id })
      .from(jures)
      .where(eq(jures.editionId, editionId));

    // Les notes validées deviennent verrouillées : plus personne ne les touche,
    // pas même un administrateur. Les brouillons restent des brouillons et ne
    // comptent pas dans le calcul.
    if (concernes.length > 0) {
      await db
        .update(notes)
        .set({ etat: 'verrouillee' })
        .where(
          and(
            inArray(
              notes.jureId,
              concernes.map((j) => j.id),
            ),
            eq(notes.etat, 'validee'),
          ),
        );
    }

    await db
      .update(jures)
      .set({ notationClotureeLe: new Date() })
      .where(eq(jures.editionId, editionId));

    await db.execute(
      raw`select audit_append('admin'::acteur_audit, ${session.utilisateurId},
                              'jury.notation_cloturee', 'edition', ${editionId})`,
    );

    redirect('/admin/competition/jury?ok=cloture');
  }

  redirect('/admin/competition/jury');
}
