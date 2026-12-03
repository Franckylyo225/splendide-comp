import { eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { db } from '@/db/client';
import { editions } from '@/db/schema';
import { sessionAdmin } from '@/modules/admin/auth';
import { competitionParAnnee } from '@/modules/admin/competitions';
import { invaliderEdition } from '@/modules/admin/invalidation';

/** Les deux parts du classement. La base vérifie que leur somme fait 1
 *  (`editions_somme_parts`) ; on le vérifie ici aussi, pour répondre par un
 *  message utile plutôt que par une erreur SQL. */
export async function POST(requete: Request, { params }: { params: Promise<{ annee: string }> }) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');

  const { annee } = await params;
  const competition = await competitionParAnnee(Number(annee));
  if (!competition) redirect('/admin');

  const retour = `/admin/competition/${competition.annee}/resultats`;
  const erreur = (message: string) => redirect(`${retour}?e=${encodeURIComponent(message)}`);

  if (competition.resultatsPubliesLe) {
    erreur('Les résultats sont proclamés : les parts ne changent plus.');
  }

  const f = await requete.formData();
  const pourcentPublic = Number(f.get('partPublic'));
  const pourcentJury = Number(f.get('partJury'));

  if (!Number.isFinite(pourcentPublic) || !Number.isFinite(pourcentJury)) {
    erreur('Les deux parts doivent être des nombres.');
  }
  if (pourcentPublic < 0 || pourcentJury < 0) {
    erreur('Une part ne peut pas être négative.');
  }
  if (Math.round(pourcentPublic + pourcentJury) !== 100) {
    erreur(
      `Les deux parts font ${Math.round(pourcentPublic + pourcentJury)} % ensemble : il en faut 100.`,
    );
  }

  await db
    .update(editions)
    .set({
      partPublic: (pourcentPublic / 100).toFixed(3),
      partJury: (pourcentJury / 100).toFixed(3),
    })
    .where(eq(editions.id, competition.id));

  invaliderEdition();
  redirect(
    `${retour}?ok=${encodeURIComponent(
      `Part du public : ${Math.round(pourcentPublic)} %, part du jury : ${Math.round(pourcentJury)} %.`,
    )}`,
  );
}
