import { eq, sql as raw } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { db } from '@/db/client';
import { editions } from '@/db/schema';
import { aLeDroit, sessionAdmin } from '@/modules/admin/auth';
import { invaliderEdition } from '@/modules/admin/invalidation';

const PHASES = [
  'competition_en_cours',
  'votes_ouverts',
  'votes_clos',
  'resultats',
  'archivee',
] as const;

/** Changement de phase, y compris l'ouverture et la fermeture des votes.
 *  Fermer les votes est irréversible dans les faits : on exige la saisie du
 *  mot CLOTURER (brief §8.3). Toute action est tracée au journal. */
export async function POST(requete: Request) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');
  if (!aLeDroit(session.role, 'changerPhase')) redirect('/admin?e=droit');

  const formulaire = await requete.formData();
  const editionId = String(formulaire.get('editionId') ?? '');
  const phase = String(formulaire.get('phase') ?? '');
  const confirmation = String(formulaire.get('confirmation') ?? '').trim().toUpperCase();
  // L'écran de retour est fourni par le formulaire, mais jamais suivi
  // aveuglément : une redirection ouverte est une redirection ouverte.
  const demande = String(formulaire.get('retour') ?? '');
  const retour = /^\/admin(\/[\w-]*)*$/.test(demande) ? demande : '/admin';

  const separateur = retour.includes('?') ? '&' : '?';
  const avecEdition = `${retour}${separateur}edition=${editionId}`;

  if (!(PHASES as readonly string[]).includes(phase)) redirect(`${avecEdition}&e=phase`);

  const [avant] = await db.select().from(editions).where(eq(editions.id, editionId)).limit(1);
  if (!avant) redirect(`${retour}${separateur}e=edition`);

  // Fermer les votes gèle la compétition : on ne le fait pas par inadvertance.
  if (avant.phaseCourante === 'votes_ouverts' && phase !== 'votes_ouverts') {
    if (confirmation !== 'CLOTURER') redirect(`${avecEdition}&e=confirmation`);
  }

  await db.update(editions).set({ phaseCourante: phase as typeof avant.phaseCourante }).where(eq(editions.id, editionId));

  await db.execute(
    raw`select audit_append('admin'::acteur_audit, ${session.utilisateurId},
                            'edition.phase_changee', 'edition', ${editionId},
                            ${JSON.stringify({ avant: avant.phaseCourante, apres: phase })}::jsonb)`,
  );

  invaliderEdition();
  redirect(`${avecEdition}&ok=phase`);
}
