import { redirect } from 'next/navigation';
import { sessionAdmin } from '@/modules/admin/auth';
import { modifierFinaliste } from '@/modules/admin/finalistes';
import { retourFinalistes, champsDuFormulaire } from '../commun';

export async function POST(
  requete: Request,
  { params }: { params: Promise<{ participationId: string }> },
) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');

  const { participationId } = await params;
  const f = await requete.formData();
  const retour = await modifierFinaliste(participationId, session.utilisateurId, champsDuFormulaire(f));

  redirect(await retourFinalistes(participationId, retour, participationId));
}
