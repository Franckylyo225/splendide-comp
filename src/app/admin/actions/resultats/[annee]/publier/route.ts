import { redirect } from 'next/navigation';
import { sessionAdmin } from '@/modules/admin/auth';
import { competitionParAnnee } from '@/modules/admin/competitions';
import { invaliderEdition } from '@/modules/admin/invalidation';
import { publierResultats } from '@/modules/results/calcul';

/** Proclamer les résultats.
 *
 *  Définitif : les scores sont figés dans `resultats`, le statut déduit passe
 *  à « Résultats publiés », et la page publique lit ces valeurs sans jamais
 *  recalculer. Trois conditions bloquantes et le mot `PUBLIER` protègent ce
 *  geste — vérifiés ici **et** dans `publierResultats()`, parce qu'une route
 *  peut être appelée sans passer par l'écran. */
export async function POST(requete: Request, { params }: { params: Promise<{ annee: string }> }) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');

  const { annee } = await params;
  const competition = await competitionParAnnee(Number(annee));
  if (!competition) redirect('/admin');

  const retour = `/admin/competition/${competition.annee}/resultats`;
  const f = await requete.formData();
  const resultat = await publierResultats(
    competition.id,
    session.utilisateurId,
    String(f.get('confirmation') ?? ''),
  );

  if (!resultat.ok) redirect(`${retour}?e=${encodeURIComponent(resultat.message)}`);

  invaliderEdition();
  redirect(
    `${retour}?ok=${encodeURIComponent(
      `Résultats proclamés : ${resultat.ecrits} lauréate${resultat.ecrits > 1 ? 's' : ''}.`,
    )}`,
  );
}
