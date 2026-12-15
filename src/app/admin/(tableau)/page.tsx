import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Plus } from 'lucide-react';
import { sessionAdmin } from '@/modules/admin/auth';
import { listeCompetitions } from '@/modules/admin/competitions';
import { gardeFousDesactives } from '@/modules/admin/tableau-de-bord';
import { ACTION_STATUT, LIBELLE_STATUT, type StatutEdition } from '@/modules/edition/statut';
import { AdminNav, TitreAdmin } from '@/ui/admin/AdminNav';
import { LienBouton } from '@/ui/primitives/Button';
import { BadgeEtat } from '@/ui/primitives/Badge';

export const dynamic = 'force-dynamic';

/** Accueil du back-office : la liste des compétitions.
 *
 *  Un écran, une tâche, un bouton. Chaque carte porte **un seul** bouton, celui
 *  qui correspond au statut de l'édition : on complète un brouillon, on
 *  surveille des votes ouverts, on saisit les notes quand ils sont fermés, on
 *  consulte des résultats proclamés. Personne n'a à choisir entre cinq écrans
 *  pour savoir où aller.
 */

const TON_STATUT: Record<StatutEdition, 'neutre' | 'succes' | 'avert' | 'alerte'> = {
  brouillon: 'neutre',
  votes_a_venir: 'avert',
  votes_ouverts: 'succes',
  votes_clos: 'avert',
  resultats_publies: 'neutre',
};

function formaterDate(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export default async function Competitions({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string }>;
}) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');

  const { ok } = await searchParams;
  const competitions = await listeCompetitions();
  const alertes = await gardeFousDesactives();

  return (
    <>
      <AdminNav active="competitions" utilisateur={session} />

      <main className="min-w-0 flex-1 p-s-5 md:p-s-8">
        <TitreAdmin
          titre="Compétitions"
          sousTitre="Une carte par édition. Le statut suit les dates de vote, personne n’a à le changer."
          action={
            <LienBouton href="/admin/competition/nouvelle" taille="compact">
              <Plus size={18} strokeWidth={2.5} aria-hidden="true" />
              Nouvelle compétition
            </LienBouton>
          }
        />

        {/* Une compétition supprimée n'a plus d'écran où se confirmer : le
            message atterrit donc ici, sur la liste d'où elle a disparu. */}
        {ok && (
          <p
            role="status"
            className="mt-s-6 rounded-champ bg-succes-50 p-s-4 font-bold text-succes-900"
          >
            {ok}
          </p>
        )}

        {alertes.length > 0 && (
          <div
            role="status"
            className="mt-s-6 rounded-champ border-2 border-avert bg-avert-50 p-s-5"
          >
            <p className="font-bold text-avert-900">Garde-fous désactivés</p>
            <ul className="mt-s-2 list-disc space-y-s-1 pl-s-5 text-petit text-avert-900">
              {alertes.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </div>
        )}

        {competitions.length === 0 ? (
          <div className="mt-s-8 rounded-champ border-2 border-dashed border-gris-300 p-s-10 text-center">
            <p className="font-display text-titre-l">Aucune compétition</p>
            <p className="mt-s-2 text-gris-600">Créez la première pour commencer.</p>
            <LienBouton href="/admin/competition/nouvelle" className="mt-s-6">
              <Plus size={18} strokeWidth={2.5} aria-hidden="true" />
              Nouvelle compétition
            </LienBouton>
          </div>
        ) : (
          <ul className="mt-s-8 grid gap-s-5 md:grid-cols-2 xl:grid-cols-3">
            {competitions.map((c) => {
              const action = ACTION_STATUT[c.statut];
              return (
                <li
                  key={c.id}
                  className="flex flex-col rounded-champ border border-gris-200 bg-white p-s-5 shadow-carte"
                >
                  <div className="flex flex-wrap items-start justify-between gap-s-3">
                    <div className="min-w-0">
                      <h2 className="font-display text-titre-l">{c.libelle}</h2>
                      <p className="mt-s-1 text-petit text-gris-600">
                        {c.estPubliee ? 'En ligne' : 'Pas encore en ligne'}
                      </p>
                    </div>
                    <BadgeEtat ton={TON_STATUT[c.statut]}>{LIBELLE_STATUT[c.statut]}</BadgeEtat>
                  </div>

                  <dl className="mt-s-5 grid grid-cols-2 gap-s-4">
                    <div>
                      <dt className="surtitre text-gris-500">Finalistes</dt>
                      <dd className="mt-s-1 font-display text-titre-m">{c.nbFinalistes}</dd>
                    </div>
                    <div>
                      <dt className="surtitre text-gris-500">Votes</dt>
                      <dd className="mt-s-1 font-display text-titre-m">
                        {c.nbVotes.toLocaleString('fr-FR')}
                      </dd>
                    </div>
                  </dl>

                  <p className="mt-s-4 text-petit text-gris-600">
                    Votes du {formaterDate(c.ouverture)} au {formaterDate(c.fermeture)}
                  </p>

                  <div className="mt-s-5 flex-1" />

                  <LienBouton
                    href={`/admin/competition/${c.annee}/${action.onglet}`}
                    taille="compact"
                    variante={c.statut === 'votes_ouverts' ? 'primaire' : 'secondaire'}
                    className="w-full"
                  >
                    {action.libelle}
                  </LienBouton>
                </li>
              );
            })}
          </ul>
        )}

        <p className="mt-s-8 text-petit text-gris-600">
          Besoin de revoir le site public ?{' '}
          <Link href="/" className="font-bold text-rose-600 underline">
            Ouvrir le site
          </Link>
        </p>
      </main>
    </>
  );
}
