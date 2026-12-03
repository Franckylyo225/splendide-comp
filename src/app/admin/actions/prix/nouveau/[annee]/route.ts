import { redirect } from 'next/navigation';
import { sessionAdmin } from '@/modules/admin/auth';
import { competitionParAnnee } from '@/modules/admin/competitions';
import { ajouterPrix } from '@/modules/admin/prix';
import { adresseResultats, champsDuFormulaire } from '../../commun';

export async function POST(requete: Request, { params }: { params: Promise<{ annee: string }> }) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');

  const { annee } = await params;
  const competition = await competitionParAnnee(Number(annee));
  if (!competition) redirect('/admin');

  const f = await requete.formData();
  const retour = await ajouterPrix(competition.id, session.utilisateurId, champsDuFormulaire(f));

  redirect(adresseResultats(competition.annee, retour, retour.ok ? undefined : 'nouveau'));
}
