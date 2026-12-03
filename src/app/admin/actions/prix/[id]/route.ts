import { redirect } from 'next/navigation';
import { sessionAdmin } from '@/modules/admin/auth';
import { modifierPrix } from '@/modules/admin/prix';
import { adresseResultats, anneeDuPrix, champsDuFormulaire } from '../commun';

export async function POST(requete: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');

  const { id } = await params;
  const annee = await anneeDuPrix(id);
  if (annee === null) redirect('/admin');

  const f = await requete.formData();
  const retour = await modifierPrix(id, session.utilisateurId, champsDuFormulaire(f));

  redirect(adresseResultats(annee, retour, id));
}
