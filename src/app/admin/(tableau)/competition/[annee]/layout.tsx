import { notFound, redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { sessionAdmin } from '@/modules/admin/auth';
import { competitionParAnnee } from '@/modules/admin/competitions';
import { LIBELLE_STATUT } from '@/modules/edition/statut';
import { AdminNav } from '@/ui/admin/AdminNav';
import { BadgeEtat } from '@/ui/primitives/Badge';
import { Bouton } from '@/ui/primitives/Button';

export const dynamic = 'force-dynamic';

/** La page d'une compétition : trois onglets, et un titre qui dit où l'on est.
 *
 *  Les onglets sont de **vrais liens** avec leur propre adresse : chaque
 *  section se partage, se recharge et s'ouvre dans un nouvel onglet. Le
 *  gabarit porte l'en-tête commun ; chaque onglet garde son propre `h2`. */
export default async function LayoutCompetition({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ annee: string }>;
}) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');

  const { annee } = await params;
  const competition = await competitionParAnnee(Number(annee));
  if (!competition) notFound();

  return (
    <>
      <AdminNav active="competitions" utilisateur={session} />

      <main className="min-w-0 flex-1 p-s-5 md:p-s-8">
        <Link
          href="/admin"
          className="inline-flex min-h-cible items-center gap-s-2 font-bold text-gris-600 hover:text-noir"
        >
          <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
          Toutes les compétitions
        </Link>

        <div className="mt-s-3 flex flex-wrap items-center gap-s-4">
          <h1 className="font-display text-display-s">{competition.libelle}</h1>
          <BadgeEtat ton={competition.statut === 'votes_ouverts' ? 'succes' : 'neutre'}>
            {LIBELLE_STATUT[competition.statut]}
          </BadgeEtat>
          {competition.estPubliee ? (
            <span className="text-petit text-gris-600">En ligne</span>
          ) : (
            // Mettre en ligne se défait : rien à saisir. Le retrait, lui,
            // fait disparaître des pages déjà partagées — il est dans l'onglet
            // Finalistes, avec son mot à écrire.
            <form
              method="post"
              action={`/admin/actions/competition/${competition.annee}/en-ligne`}
            >
              <input type="hidden" name="action" value="mettre" />
              <Bouton type="submit" taille="compact" variante="secondaire">
                Mettre en ligne
              </Bouton>
            </form>
          )}
        </div>

        {children}
      </main>
    </>
  );
}
