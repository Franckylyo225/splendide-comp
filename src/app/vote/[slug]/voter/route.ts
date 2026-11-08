import { redirect } from 'next/navigation';
import { contexteRequete } from '@/modules/vote/requete';
import { voterAvecSession } from '@/modules/vote/service';
import { poserSessionVotant, sessionVotant } from '@/modules/vote/session';

/** Porte d'entrée du vote sans JavaScript.
 *  Le bouton Voter de la fiche est un vrai formulaire qui poste ici. Si le
 *  numéro est déjà vérifié, le vote est enregistré tout de suite ; sinon on
 *  envoie la votante saisir son numéro. Avec JavaScript, l'îlot client
 *  intercepte le clic et ouvre la modale : cette route n'est jamais atteinte. */
export async function POST(requete: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const url = new URL(requete.url);
  const session = await sessionVotant();

  if (!session) redirect(`/vote/${slug}/numero${url.search}`);

  const { ip, empreinte, source } = await contexteRequete(url);
  const resultat = await voterAvecSession({
    slug,
    votantId: session.votantId,
    ip,
    empreinte,
    source,
  });

  if (!resultat.ok) redirect(`/vote/${slug}?e=${resultat.code}`);

  await poserSessionVotant(resultat.votantId, resultat.dureeSessionJours);
  redirect(`/vote/${slug}/merci`);
}
