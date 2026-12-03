import { notFound, redirect } from 'next/navigation';
import { competitionParAnnee } from '@/modules/admin/competitions';
import { ACTION_STATUT } from '@/modules/edition/statut';

/** L'adresse d'une compétition sans onglet renvoie vers celui que son statut
 *  désigne : on complète un brouillon, on surveille des votes ouverts, on
 *  saisit les notes quand ils sont fermés. Un écran, une tâche. */
export default async function Competition({ params }: { params: Promise<{ annee: string }> }) {
  const { annee } = await params;
  const competition = await competitionParAnnee(Number(annee));
  if (!competition) notFound();

  redirect(`/admin/competition/${competition.annee}/${ACTION_STATUT[competition.statut].onglet}`);
}
