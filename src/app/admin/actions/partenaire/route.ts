import { redirect } from 'next/navigation';
import { sessionAdmin } from '@/modules/admin/auth';
import { invaliderPartenaires } from '@/modules/admin/invalidation';
import {
  changerLogo,
  creerPartenaire,
  modifierPartenaire,
  retirerLogo,
  supprimerPartenaire,
  type Retour,
} from '@/modules/admin/partenaires';

const RETOUR = '/admin/partenaires';

/** La liste unique des partenaires.
 *  Droit `gererContenus` : c'est de l'éditorial, pas du pilotage de vote. */
export async function POST(requete: Request) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');

  const f = await requete.formData();
  const champ = (nom: string) => String(f.get(nom) ?? '');
  const intention = champ('intention');
  const id = champ('partenaireId');
  const moi = session.utilisateurId;

  let retour: Retour;

  switch (intention) {
    case 'creer':
      retour = await creerPartenaire(
        {
          nom: champ('nom'),
          type: champ('type'),
          siteUrl: champ('siteUrl'),
          description: champ('description'),
          roleAffiche: champ('roleAffiche'),
        },
        moi,
      );
      break;

    case 'modifier':
      retour = await modifierPartenaire(
        id,
        {
          nom: champ('nom'),
          type: champ('type'),
          siteUrl: champ('siteUrl'),
          description: champ('description'),
          roleAffiche: champ('roleAffiche'),
          ordre: Number(f.get('ordre') ?? 0),
        },
        moi,
      );
      break;

    case 'logo':
      retour = await changerLogo(id, f.get('logo'), moi);
      break;

    case 'logoRetirer':
      retour = await retirerLogo(id, moi);
      break;

    case 'supprimer':
      retour = await supprimerPartenaire(id, champ('confirmation'), moi);
      break;


    default:
      retour = { ok: false, message: 'Action inconnue.' };
  }

  // La liste s'affiche sur le site public : sans cette invalidation, l'équipe
  // changerait un logo ou un ordre et ne verrait rien bouger.
  if (retour.ok) invaliderPartenaires();

  // En cas de refus, le panneau reste ouvert sur le partenaire concerné — et
  // le tiroir d'ajout se rouvre avec le message, sinon un nom déjà pris
  // renverrait sur une liste muette.
  const panneau =
    !retour.ok && ['modifier', 'logo', 'logoRetirer'].includes(intention)
      ? `&modifier=${id}`
      : !retour.ok && intention === 'supprimer'
        ? `&supprimer=${id}`
        : !retour.ok && intention === 'creer'
          ? '&ajouter=1'
          : '';
  const cle = retour.ok ? 'ok' : 'e';
  redirect(`${RETOUR}?${cle}=${encodeURIComponent(retour.message)}${panneau}`);
}
