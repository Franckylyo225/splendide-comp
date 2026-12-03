import { eq, sql as raw } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { db } from '@/db/client';
import { editions } from '@/db/schema';
import { sessionAdmin } from '@/modules/admin/auth';
import { competitionParAnnee } from '@/modules/admin/competitions';
import { invaliderEdition } from '@/modules/admin/invalidation';

/** Ouvrir ou fermer les votes, maintenant.
 *
 *  Le statut se déduit des dates : « ouvrir maintenant » ne pose donc pas un
 *  drapeau, il **déplace la date d'ouverture** à l'instant présent. Fermer
 *  déplace la fermeture. C'est la même vérité que celle que lit le
 *  déclencheur `votes_fenetre` en base — il n'y a pas deux endroits qui
 *  pourraient se contredire.
 *
 *  Ouvrir les votes pose aussi l'édition en ligne si elle ne l'était pas :
 *  des votes ouverts sur une édition invisible n'auraient aucun sens.
 */
export async function POST(requete: Request, { params }: { params: Promise<{ annee: string }> }) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');

  const { annee } = await params;
  const competition = await competitionParAnnee(Number(annee));
  if (!competition) redirect('/admin');

  const retour = `/admin/competition/${competition.annee}/votes`;
  const formulaire = await requete.formData();
  const action = String(formulaire.get('action') ?? '');

  if (competition.resultatsPubliesLe) {
    redirect(`${retour}?e=Les résultats sont proclamés : les votes ne se rouvrent pas.`);
  }

  if (action === 'ouvrir') {
    await db
      .update(editions)
      .set({
        estPubliee: true,
        ouvertureVotes: new Date(),
        // Sans date de fin, l'édition resterait ouverte indéfiniment. Deux
        // semaines, la durée de la finale ; l'équipe l'ajuste aux paramètres.
        fermetureVotes:
          competition.fermeture && competition.fermeture > new Date()
            ? competition.fermeture
            : new Date(Date.now() + 14 * 24 * 3600 * 1000),
      })
      .where(eq(editions.id, competition.id));
  } else if (action === 'fermer') {
    await db
      .update(editions)
      .set({ fermetureVotes: new Date() })
      .where(eq(editions.id, competition.id));
  } else {
    redirect(`${retour}?e=Action inconnue.`);
  }

  await db.execute(
    raw`select audit_append('admin', ${session.utilisateurId},
                            ${action === 'ouvrir' ? 'votes.ouverts' : 'votes.clos'},
                            'edition', ${competition.id})`,
  );

  invaliderEdition();
  redirect(`${retour}?ok=${action === 'ouvrir' ? 'ouverts' : 'fermes'}`);
}
