import { redirect } from 'next/navigation';
import { aLeDroit, sessionAdmin } from '@/modules/admin/auth';
import { invaliderEdition } from '@/modules/admin/invalidation';
import { invaliderVotes } from '@/modules/admin/votes';

export async function POST(requete: Request) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');
  if (!aLeDroit(session.role, 'invaliderVotes')) redirect('/admin/competition/votes?e=droit');

  const formulaire = await requete.formData();
  const ids = formulaire.getAll('vote').map(String);
  const motif = String(formulaire.get('motif') ?? '');
  const commentaire = String(formulaire.get('commentaire') ?? '');

  const resultat = await invaliderVotes({
    ids,
    motif,
    commentaire,
    utilisateurId: session.utilisateurId,
  });

  if (!resultat.ok) redirect(`/admin/competition/votes?e=${encodeURIComponent(resultat.message)}`);

  invaliderEdition();
  redirect(`/admin/competition/votes?invalides=${resultat.nombre}`);
}
