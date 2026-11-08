import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { chargerNotation, listeANoter } from '@/modules/jury/service';
import { sessionJure } from '@/modules/jury/session';
import { BadgeEtat } from '@/ui/primitives/Badge';
import { GrilleNotation } from '@/ui/components/GrilleNotation';
import { VideoFacade } from '@/ui/components/VideoFacade';

export const metadata: Metadata = { title: 'Noter une finaliste', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function PageNotation({
  params,
  searchParams,
}: {
  params: Promise<{ participationId: string }>;
  searchParams: Promise<{ confirmer?: string; e?: string }>;
}) {
  const session = await sessionJure();
  if (!session) redirect('/jury');

  const { participationId } = await params;
  const { confirmer, e } = await searchParams;

  const donnees = await chargerNotation(session.jureId, participationId);
  // Une finaliste hors de ses catégories est introuvable, pas « interdite » :
  // le juré n'apprend même pas qu'elle existe.
  if (!donnees) notFound();

  const { fiche, criteres, etat } = donnees;
  const figee = etat === 'validee' || etat === 'verrouillee' || Boolean(donnees.jure.clotureLe);

  const toutes = await listeANoter(session.jureId);
  const index = toutes.findIndex((l) => l.participationId === participationId);
  const precedente = index > 0 ? toutes[index - 1] : null;
  const suivante = index >= 0 && index < toutes.length - 1 ? toutes[index + 1] : null;

  return (
    <>
      <div className="bg-nuit-900 text-white">
        <div className="conteneur flex h-14 items-center justify-between gap-s-4">
          <Link href="/jury/liste" className="flex min-h-cible items-center gap-s-2 font-bold">
            <ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />
            Liste des finalistes
          </Link>

          <div className="flex items-center gap-s-3 text-petit">
            {precedente ? (
              <Link
                href={`/jury/noter/${precedente.participationId}`}
                className="min-h-cible rounded-pilule border border-nuit-600 px-s-4 font-bold"
              >
                ‹ Précédente
              </Link>
            ) : (
              <span className="px-s-4 text-gris-500">‹ Précédente</span>
            )}
            <span className="text-gris-400">
              {index + 1} / {toutes.length}
            </span>
            {suivante ? (
              <Link
                href={`/jury/noter/${suivante.participationId}`}
                className="min-h-cible rounded-pilule border border-nuit-600 px-s-4 font-bold"
              >
                Suivante ›
              </Link>
            ) : (
              <span className="px-s-4 text-gris-500">Suivante ›</span>
            )}
          </div>
        </div>
      </div>

      <div className="conteneur grid gap-s-8 py-s-8 md:grid-cols-12">
        <div className="md:col-span-5">
          <p className="surtitre text-rose-600">
            {fiche.categorie}
            {fiche.zone ? ` · ${fiche.zone}` : ''}
          </p>
          <h1 className="mt-s-2 font-display text-display-m">
            {fiche.prenom} {fiche.nom}
          </h1>
          <p className="mt-s-2 text-gris-600">
            Finaliste n° {String(fiche.numero).padStart(2, '0')}
            {fiche.activite ? ` · ${fiche.activite}` : ''}
          </p>

          <div className="mt-s-5">
            {fiche.videoRef ? (
              <VideoFacade
                videoRef={fiche.videoRef}
                titre={`Vidéo de vente de ${fiche.prenom} ${fiche.nom}`}
              />
            ) : (
              <p className="rounded-bloc border-2 border-dashed border-gris-200 p-s-8 text-center text-gris-600">
                La vidéo de vente n’a pas encore été déposée par l’organisation.
              </p>
            )}
          </div>

          {figee && (
            <p className="mt-s-5">
              <BadgeEtat ton="succes">
                {donnees.jure.clotureLe ? 'Notation close' : 'Notes validées'}
              </BadgeEtat>
              <span className="mt-s-2 block text-petit text-gris-600">
                Ces notes sont définitives. Pour signaler une erreur, écrivez à l’organisation.
              </span>
            </p>
          )}
        </div>

        <div className="md:col-span-7">
          {e && (
            <p role="alert" className="mb-s-4 rounded-champ bg-alerte-50 p-s-3 text-alerte-900">
              {decodeURIComponent(e)}
            </p>
          )}

          {/* Confirmation sans JavaScript : une étape explicite avant l'irréversible. */}
          {confirmer === '1' && !figee && (
            <section className="mb-s-6 rounded-bloc border-2 border-rose-500 bg-rose-50 p-s-6">
              <h2 className="font-display text-display-s">Valider définitivement ?</h2>
              <p className="mt-s-3">
                Vos notes pour {fiche.prenom} {fiche.nom} seront définitives. Vous ne pourrez plus
                les modifier.
              </p>
              <div className="mt-s-5 flex flex-wrap gap-s-3">
                <form method="post" action={`/jury/noter/${participationId}/enregistrer`}>
                  <input type="hidden" name="action" value="valider-confirme" />
                  <button
                    type="submit"
                    className="min-h-[48px] rounded-pilule bg-rose-500 px-s-6 font-bold uppercase tracking-wide text-white"
                  >
                    Je valide
                  </button>
                </form>
                <Link
                  href={`/jury/noter/${participationId}`}
                  className="inline-flex min-h-[48px] items-center rounded-pilule border-2 border-gris-200 bg-white px-s-6 font-bold"
                >
                  Annuler
                </Link>
              </div>
            </section>
          )}

          <GrilleNotation
            participationId={participationId}
            criteres={criteres}
            commentaireGlobal={donnees.commentaireGlobal}
            figee={figee}
          />
        </div>
      </div>
    </>
  );
}
