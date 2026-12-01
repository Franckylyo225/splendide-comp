import { redirect } from 'next/navigation';
import { sessionAdmin } from '@/modules/admin/auth';
import {
  activerDeuxFacteurs,
  changerMonMotDePasse,
  changerPhoto,
  desactiverDeuxFacteurs,
  modifierMonProfil,
  preparerDeuxFacteurs,
  retirerPhoto,
  type Retour,
} from '@/modules/admin/comptes';

/** Son propre profil : nom, adresse, mot de passe, second facteur.
 *  Aucun droit particulier — chacun gère son compte, et personne d'autre. */
export async function POST(requete: Request) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');

  const f = await requete.formData();
  const champ = (nom: string) => String(f.get(nom) ?? '');
  const intention = champ('intention');
  const moi = session.utilisateurId;

  let retour: Retour;
  // Le mot de passe et le second facteur vivent dans l'onglet Sécurité, la
  // photo et l'identité dans Mon profil : le retour suit l'écran d'où part
  // l'action, sinon la personne est renvoyée ailleurs qu'où elle a cliqué.
  const onglet = ['motDePasse', 'deuxFacteursPreparer', 'deuxFacteursActiver', 'deuxFacteursDesactiver'].includes(
    intention,
  )
    ? 'securite'
    : 'profil';

  switch (intention) {
    case 'identite': {
      // Le nom affiché par la navigation n'a pas besoin d'être rafraîchi dans
      // le cookie : `sessionAdmin()` le relit en base à chaque page.
      retour = await modifierMonProfil(moi, { nom: champ('nom'), email: champ('email') });
      break;
    }

    case 'motDePasse':
      retour = await changerMonMotDePasse(
        moi,
        champ('actuel'),
        champ('nouveau'),
        champ('confirmation'),
      );
      break;

    case 'deuxFacteursPreparer':
      retour = await preparerDeuxFacteurs(moi);
      break;

    case 'deuxFacteursActiver':
      retour = await activerDeuxFacteurs(moi, champ('code'));
      break;

    case 'deuxFacteursDesactiver':
      retour = await desactiverDeuxFacteurs(moi, champ('motDePasse'));
      break;

    case 'photo':
      retour = await changerPhoto(moi, f.get('photo'));
      break;

    case 'photoRetirer':
      retour = await retirerPhoto(moi);
      break;

    default:
      retour = { ok: false, message: 'Action inconnue.' };
  }

  const cle = retour.ok ? 'ok' : 'e';
  redirect(`/admin/parametres?onglet=${onglet}&${cle}=${encodeURIComponent(retour.message)}`);
}
