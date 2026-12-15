import { redirect } from 'next/navigation';
import { sessionAdmin } from '@/modules/admin/auth';
import { competitionParAnnee } from '@/modules/admin/competitions';
import { supprimerCompetition } from '@/modules/admin/configuration';
import { invaliderEdition } from '@/modules/admin/invalidation';

/** Supprimer une compétition.
 *
 *  Réservé à ce qui n'a jamais existé publiquement : pas en ligne, pas
 *  proclamée, aucune voix. Les trois conditions sont revérifiées ici et pas
 *  seulement à l'écran — une route se poste sans passer par la page.
 *
 *  La base pose le dernier verrou : `votes.edition_id` est en RESTRICT, donc
 *  une édition qui porte des voix ne s'efface pas, quoi qu'on envoie. */
export async function POST(requete: Request, { params }: { params: Promise<{ annee: string }> }) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');

  const { annee } = await params;
  const competition = await competitionParAnnee(Number(annee));
  if (!competition) redirect('/admin');

  const retour = `/admin/competition/${competition.annee}/configuration`;
  const f = await requete.formData();

  if (String(f.get('confirmation') ?? '').trim().toUpperCase() !== 'SUPPRIMER') {
    redirect(`${retour}?e=${encodeURIComponent('Saisissez SUPPRIMER pour effacer la compétition.')}`);
  }

  const resultat = await supprimerCompetition(competition, session.utilisateurId);
  if (!resultat.ok) redirect(`${retour}?e=${encodeURIComponent(resultat.message)}`);

  invaliderEdition();
  redirect(
    `/admin?ok=${encodeURIComponent(`Compétition ${competition.annee} supprimée.`)}`,
  );
}
