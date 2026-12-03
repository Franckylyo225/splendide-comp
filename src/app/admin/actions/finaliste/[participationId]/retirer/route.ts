import { redirect } from 'next/navigation';
import { sessionAdmin } from '@/modules/admin/auth';
import { retirerFinaliste } from '@/modules/admin/finalistes';
import { retourFinalistes } from '../../commun';

export async function POST(
  _requete: Request,
  { params }: { params: Promise<{ participationId: string }> },
) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');

  const { participationId } = await params;
  const retour = await retirerFinaliste(participationId, session.utilisateurId);

  redirect(await retourFinalistes(participationId, retour));
}
