import { eq, sql as raw } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { db } from '@/db/client';
import { editions } from '@/db/schema';
import { sessionAdmin } from '@/modules/admin/auth';
import { competitionParAnnee } from '@/modules/admin/competitions';
import { invaliderEdition } from '@/modules/admin/invalidation';

/** Mettre une compétition en ligne, ou la retirer du site.
 *
 *  `est_publiee` est l'interrupteur public, séparé des dates de vote : une
 *  édition peut être en ligne avec ses votes à venir, c'est précisément l'état
 *  « Votes à venir ». Mettre en ligne se défait, donc rien à saisir ; retirer
 *  fait disparaître des pages que des gens ont peut-être partagées, donc le
 *  mot `RETIRER` est demandé. */
export async function POST(requete: Request, { params }: { params: Promise<{ annee: string }> }) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');

  const { annee } = await params;
  const competition = await competitionParAnnee(Number(annee));
  if (!competition) redirect('/admin');

  const retour = `/admin/competition/${competition.annee}/finalistes`;
  const f = await requete.formData();
  const action = String(f.get('action') ?? '');

  if (action === 'mettre') {
    await db.update(editions).set({ estPubliee: true }).where(eq(editions.id, competition.id));
    await db.execute(
      raw`select audit_append('admin', ${session.utilisateurId}, 'edition.mise_en_ligne',
                              'edition', ${competition.id})`,
    );
    invaliderEdition();
    redirect(`${retour}?ok=${encodeURIComponent('Compétition en ligne.')}`);
  }

  if (action === 'retirer') {
    if (String(f.get('confirmation') ?? '').trim().toUpperCase() !== 'RETIRER') {
      redirect(`${retour}?e=${encodeURIComponent('Saisissez RETIRER pour la retirer du site.')}`);
    }
    await db.update(editions).set({ estPubliee: false }).where(eq(editions.id, competition.id));
    await db.execute(
      raw`select audit_append('admin', ${session.utilisateurId}, 'edition.retiree',
                              'edition', ${competition.id})`,
    );
    invaliderEdition();
    redirect(`${retour}?ok=${encodeURIComponent('Compétition retirée du site.')}`);
  }

  redirect(`${retour}?e=${encodeURIComponent('Action inconnue.')}`);
}
