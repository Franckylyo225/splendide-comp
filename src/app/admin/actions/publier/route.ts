import { redirect } from 'next/navigation';
import { aLeDroit, sessionAdmin } from '@/modules/admin/auth';
import { invaliderEdition } from '@/modules/admin/invalidation';
import { publierResultats } from '@/modules/results/calcul';

export async function POST(requete: Request) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');
  if (!aLeDroit(session.role, 'publierResultats')) redirect('/admin/competition/resultats?e=droit');

  const formulaire = await requete.formData();
  const editionId = String(formulaire.get('editionId') ?? '');
  const confirmation = String(formulaire.get('confirmation') ?? '').trim().toUpperCase();

  // Publier proclame les lauréates : on ne le fait pas d'un clic distrait.
  if (confirmation !== 'PUBLIER') redirect('/admin/competition/resultats?e=confirmation');

  const resultat = await publierResultats(editionId, session.utilisateurId);
  if (!resultat.ok) redirect(`/admin/competition/resultats?e=${encodeURIComponent(resultat.message)}`);

  invaliderEdition();
  redirect(`/admin/competition/resultats?publies=${resultat.ecrits}`);
}
