import { redirect } from 'next/navigation';
import { aLeDroit, sessionAdmin } from '@/modules/admin/auth';
import {
  changerAcces,
  changerRole,
  creerCompte,
  modifierCompte,
  reinitialiserMotDePasse,
  supprimerCompte,
  type Retour,
} from '@/modules/admin/comptes';

const RETOUR = '/admin/parametres?onglet=utilisateurs';

/** Les comptes des autres. Réservé au super-admin : c'est le droit qui donne
 *  tous les autres. */
export async function POST(requete: Request) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');
  if (!aLeDroit(session.role, 'gererUtilisateurs')) {
    redirect(`${RETOUR}&e=${encodeURIComponent('Seul le super-admin gère les comptes.')}`);
  }

  const f = await requete.formData();
  const champ = (nom: string) => String(f.get(nom) ?? '');
  const id = champ('utilisateurId');

  let retour: Retour;

  switch (champ('intention')) {
    case 'creer':
      retour = await creerCompte(
        {
          nom: champ('nom'),
          email: champ('email'),
          role: champ('role'),
          motDePasse: champ('motDePasse'),
        },
        session.utilisateurId,
      );
      break;

    case 'role':
      retour = await changerRole(id, champ('role'), session.utilisateurId);
      break;

    case 'modifier':
      retour = await modifierCompte(
        id,
        { nom: champ('nom'), email: champ('email'), role: champ('role') },
        session.utilisateurId,
      );
      break;

    case 'supprimer':
      retour = await supprimerCompte(id, champ('confirmation'), session.utilisateurId);
      break;

    case 'desactiver':
      retour = await changerAcces(id, false, session.utilisateurId);
      break;

    case 'reactiver':
      retour = await changerAcces(id, true, session.utilisateurId);
      break;

    case 'reinitialiser':
      retour = await reinitialiserMotDePasse(id, session.utilisateurId);
      break;

    default:
      retour = { ok: false, message: 'Action inconnue.' };
  }

  // En cas de refus, le panneau d'édition reste ouvert sur le compte concerné :
  // la correction se fait là où la saisie a eu lieu.
  const panneau = !retour.ok && (champ('intention') === 'modifier' || champ('intention') === 'supprimer')
    ? `&${champ('intention') === 'modifier' ? 'modifier' : 'supprimer'}=${id}`
    : '';
  const cle = retour.ok ? 'ok' : 'e';
  redirect(`${RETOUR}${panneau}&${cle}=${encodeURIComponent(retour.message)}`);
}
