import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { aLeDroit, sessionAdmin } from '@/modules/admin/auth';
import { chargerNotation } from '@/modules/jury/service';
import { AdminNav } from '@/ui/admin/AdminNav';
import { EnTeteCompetition } from '@/ui/admin/EnTeteCompetition';
import { TitreAdmin } from '@/ui/admin/AdminNav';
import { demandesNonTraitees, editionPilotee } from '@/modules/admin/tableau-de-bord';

export const metadata: Metadata = { title: 'Saisie des notes', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function PageSaisirNotes({
  params,
  searchParams,
}: {
  params: Promise<{ jureId: string; participationId: string }>;
  searchParams: Promise<{ ok?: string; e?: string }>;
}) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');
  if (!aLeDroit(session.role, 'gererJury')) redirect('/admin?e=droit');

  const { jureId, participationId } = await params;
  const { ok, e } = await searchParams;

  const pilotee = await editionPilotee();
  if (!pilotee) redirect('/admin');

  const notation = await chargerNotation(jureId, participationId);
  if (!notation) redirect(`/admin/competition/jury/noter/${jureId}`);

  const [demandes] = await Promise.all([demandesNonTraitees()]);
  const verrouillee = notation.etat === 'verrouillee' || notation.etat === 'validee';

  return (
    <>
      <AdminNav
        active="competition"
        edition={{
          annee: pilotee.edition.annee,
          regionHonneur: pilotee.edition.regionHonneur,
          phase: pilotee.edition.phaseCourante,
        }}
        utilisateur={session}
        compteurs={{ demandes }}
      />

      <div className="min-w-0 flex-1 p-s-6 md:p-s-10">
        <EnTeteCompetition actif="jury" />
        <TitreAdmin
          titre={`${notation.fiche.prenom} ${notation.fiche.nom}`}
          sousTitre={`Notes de ${notation.jure.nom} · ${notation.fiche.categorie}`}
        />

        <p className="mt-s-4">
          <Link
            href={`/admin/competition/jury/noter/${jureId}`}
            className="font-bold text-rose-600 underline"
          >
            ← Retour à la liste
          </Link>
        </p>

        {ok === 'enregistre' && (
          <p className="mt-s-5 rounded-champ bg-succes-50 p-s-4 text-succes-900">
            Notes enregistrées.
          </p>
        )}
        {ok === 'valide' && (
          <p className="mt-s-5 rounded-champ bg-succes-50 p-s-4 text-succes-900">
            Notes validées et verrouillées.
          </p>
        )}
        {e && (
          <p role="alert" className="mt-s-5 rounded-champ bg-alerte-50 p-s-4 text-alerte-900">
            {e}
          </p>
        )}

        {verrouillee ? (
          <div className="mt-s-8 rounded-bloc border border-gris-200 bg-white p-s-6">
            <p className="font-bold text-gris-600">Notes déjà validées — lecture seule</p>
            <ul className="mt-s-4 space-y-s-3">
              {notation.criteres.map((c) => (
                <li key={c.id} className="flex items-center justify-between border-b border-gris-100 pb-s-2">
                  <div>
                    <p className="font-bold">{c.nom}</p>
                    {c.aide && <p className="text-petit text-gris-600">{c.aide}</p>}
                  </div>
                  <p className="text-corps-l font-bold">
                    {c.valeur !== null ? `${c.valeur} / ${c.noteMax}` : '—'}
                  </p>
                </li>
              ))}
            </ul>
            {notation.commentaireGlobal && (
              <div className="mt-s-4 rounded-champ bg-gris-50 p-s-4">
                <p className="text-petit font-bold text-gris-600">Commentaire global</p>
                <p className="mt-s-2">{notation.commentaireGlobal}</p>
              </div>
            )}
          </div>
        ) : (
          <form
            method="post"
            action={`/admin/actions/jury/noter`}
            className="mt-s-8 rounded-bloc border border-gris-200 bg-white p-s-6"
          >
            <input type="hidden" name="jureId" value={jureId} />
            <input type="hidden" name="participationId" value={participationId} />

            <ul className="space-y-s-5">
              {notation.criteres.map((c) => (
                <li key={c.id}>
                  <label htmlFor={`note-${c.id}`} className="block font-bold">
                    {c.nom} <span className="font-normal text-gris-600">(sur {c.noteMax})</span>
                  </label>
                  {c.aide && <p className="mt-s-1 text-petit text-gris-600">{c.aide}</p>}
                  <input
                    id={`note-${c.id}`}
                    name={`note:${c.id}`}
                    type="number"
                    min={0}
                    max={c.noteMax}
                    step="0.5"
                    defaultValue={c.valeur ?? ''}
                    className="mt-s-2 min-h-[48px] w-full max-w-[200px] rounded-champ border-2 border-gris-200 px-s-4 text-corps-l focus:border-rose-600"
                  />
                  <textarea
                    name={`com:${c.id}`}
                    placeholder="Commentaire (optionnel)"
                    rows={2}
                    defaultValue={c.commentaire}
                    className="mt-s-2 w-full rounded-champ border border-gris-200 px-s-4 py-s-2 text-petit"
                  />
                </li>
              ))}
            </ul>

            <div className="mt-s-5">
              <label htmlFor="commentaireGlobal" className="block font-bold">
                Commentaire global
              </label>
              <textarea
                id="commentaireGlobal"
                name="commentaireGlobal"
                rows={3}
                defaultValue={notation.commentaireGlobal}
                placeholder="Commentaire d'ensemble sur cette finaliste (optionnel)"
                className="mt-s-2 w-full rounded-champ border border-gris-200 px-s-4 py-s-2"
              />
            </div>

            <div className="mt-s-6 flex flex-wrap gap-s-4">
              <button
                type="submit"
                name="action"
                value="brouillon"
                className="min-h-[48px] rounded-pilule border-2 border-gris-200 px-s-6 font-bold hover:border-noir"
              >
                Enregistrer en brouillon
              </button>
              <button
                type="submit"
                name="action"
                value="valider"
                className="min-h-[48px] rounded-pilule bg-rose-500 px-s-6 font-bold text-white hover:bg-rose-600"
              >
                Valider définitivement
              </button>
            </div>
          </form>
        )}
      </div>
    </>
  );
}
