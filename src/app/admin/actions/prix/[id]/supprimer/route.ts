import { redirect } from 'next/navigation';
import { sessionAdmin } from '@/modules/admin/auth';
import { supprimerPrix } from '@/modules/admin/prix';
import { adresseResultats, anneeDuPrix } from '../../commun';

export async function POST(_requete: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');

  const { id } = await params;
  const annee = await anneeDuPrix(id);
  if (annee === null) redirect('/admin');

  const retour = await supprimerPrix(id, session.utilisateurId);
  redirect(adresseResultats(annee, retour));
}
