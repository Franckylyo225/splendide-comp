import { redirect } from 'next/navigation';
import { sessionAdmin } from '@/modules/admin/auth';
import { competitionParAnnee } from '@/modules/admin/competitions';
import { ajouterFinaliste } from '@/modules/admin/finalistes';
import { champsDuFormulaire, adresseFinalistes } from '../../commun';

export async function POST(requete: Request, { params }: { params: Promise<{ annee: string }> }) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');

  const { annee } = await params;
  const competition = await competitionParAnnee(Number(annee));
  if (!competition) redirect('/admin');

  const f = await requete.formData();
  const retour = await ajouterFinaliste(competition.id, session.utilisateurId, champsDuFormulaire(f));

  // Un refus réaffiche la fiche de saisie, pas la liste : sinon la personne
  // perd ce qu'elle venait de taper sans savoir où le retrouver.
  redirect(
    adresseFinalistes(competition.annee, retour, retour.ok ? undefined : 'nouvelle'),
  );
}
