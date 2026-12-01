import { redirect } from 'next/navigation';
import { aLeDroit, sessionAdmin } from '@/modules/admin/auth';
import { verifierChaineAudit } from '@/modules/admin/comptes';

/** Rejoue la chaîne de hachage du journal d'audit. Lecture seule : la
 *  vérification ne peut rien casser, mais elle parcourt tout le journal, donc
 *  elle se déclenche à la demande et non à chaque affichage. */
export async function POST() {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');
  if (!aLeDroit(session.role, 'voirJournal')) {
    redirect(
      `/admin/parametres?onglet=securite&e=${encodeURIComponent(
        'Votre rôle ne permet pas de vérifier le journal.',
      )}`,
    );
  }

  const retour = await verifierChaineAudit();
  const cle = retour.ok ? 'ok' : 'e';
  redirect(`/admin/parametres?onglet=securite&${cle}=${encodeURIComponent(retour.message)}`);
}
