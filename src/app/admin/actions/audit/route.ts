import { redirect } from 'next/navigation';
import { sessionAdmin } from '@/modules/admin/auth';
import { verifierChaineAudit } from '@/modules/admin/comptes';

/** Rejoue la chaîne de hachage du journal d'audit. Lecture seule : la
 *  vérification ne peut rien casser, mais elle parcourt tout le journal, donc
 *  elle se déclenche à la demande et non à chaque affichage. */
export async function POST() {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');

  const retour = await verifierChaineAudit();
  const cle = retour.ok ? 'ok' : 'e';
  redirect(`/admin/parametres?onglet=securite&${cle}=${encodeURIComponent(retour.message)}`);
}
