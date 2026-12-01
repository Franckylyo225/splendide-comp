import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AlertTriangle, Download } from 'lucide-react';
import { dateHeure } from '@/lib/format/date';
import { aLeDroit, sessionAdmin } from '@/modules/admin/auth';
import { editionPilotee, demandesNonTraitees } from '@/modules/admin/tableau-de-bord';
import { MOTIFS_INVALIDATION, anomaliesDe, listerVotes } from '@/modules/admin/votes';
import { AdminNav, TitreAdmin } from '@/ui/admin/AdminNav';
import { EnTeteCompetition } from '@/ui/admin/EnTeteCompetition';
import { BadgeEtat } from '@/ui/primitives/Badge';

export const metadata: Metadata = { title: 'Votes', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function PageVotes({
  searchParams,
}: {
  searchParams: Promise<{ etat?: string; e?: string; invalides?: string }>;
}) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');
  if (!aLeDroit(session.role, 'voirVotes')) redirect('/admin?e=droit');

  const { etat, e, invalides } = await searchParams;
  const pilotee = await editionPilotee();
  if (!pilotee) redirect('/admin');

  const edition = pilotee.edition;
  const [lignes, lesAnomalies, demandes] = await Promise.all([
    listerVotes({
      editionId: edition.id,
      etat: etat === 'valide' || etat === 'invalide' ? etat : undefined,
      limite: 200,
    }),
    anomaliesDe(edition.id),
    demandesNonTraitees(),
  ]);

  const peutInvalider = aLeDroit(session.role, 'invaliderVotes');
  const ouvertes = lesAnomalies.filter((a) => !a.traiteeLe);

  return (
    <>
      <AdminNav
        active="competition"
        edition={{
          annee: edition.annee,
          regionHonneur: edition.regionHonneur,
          phase: edition.phaseCourante,
        }}
        utilisateur={session}
        compteurs={{ votes: ouvertes.length, demandes }}
      />

      <div className="min-w-0 flex-1 p-s-6 md:p-s-10">
        <EnTeteCompetition actif="votes" />
        <TitreAdmin
          titre="Votes"
          sousTitre={`Édition ${edition.annee} · les numéros ne sont jamais affichés en entier`}
          action={
            <a
              href="/admin/actions/export-votes"
              className="inline-flex min-h-[48px] items-center gap-s-2 rounded-pilule border-2 border-noir px-s-6 font-bold"
            >
              <Download size={18} strokeWidth={2} aria-hidden="true" />
              Exporter en CSV
            </a>
          }
        />

        {e && (
          <p role="alert" className="mt-s-5 rounded-champ bg-alerte-50 p-s-4 text-alerte-900">
            {e}
          </p>
        )}
        {invalides && (
          <p className="mt-s-5 rounded-champ bg-succes-50 p-s-4 text-succes-900">
            {invalides} vote{Number(invalides) > 1 ? 's' : ''} invalidé
            {Number(invalides) > 1 ? 's' : ''}. L’opération est inscrite au journal d’audit.
          </p>
        )}

        {/* Anomalies */}
        <section className="mt-s-8">
          <h2 className="font-bold">
            Anomalies détectées{' '}
            <span className="font-normal text-gris-600">
              {ouvertes.length} ouverte{ouvertes.length > 1 ? 's' : ''}
            </span>
          </h2>

          {lesAnomalies.length === 0 ? (
            <p className="mt-s-3 text-gris-600">Aucune anomalie détectée.</p>
          ) : (
            <ul className="mt-s-4 grid gap-s-3 lg:grid-cols-2">
              {lesAnomalies.map((a) => (
                <li
                  key={a.id}
                  className="flex gap-s-3 rounded-bloc border border-gris-200 bg-white p-s-5"
                >
                  <AlertTriangle
                    size={20}
                    strokeWidth={2}
                    className="mt-1 shrink-0 text-avert-600"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="font-bold">
                      {a.type.replace(/_/g, ' ')}
                      {a.numero !== null && a.prenom
                        ? ` · ${a.prenom} ${a.nom} (n° ${String(a.numero).padStart(2, '0')})`
                        : ''}
                    </p>
                    <p className="mt-s-1 text-petit text-gris-600">
                      Score {Number(a.score).toFixed(1).replace('.', ',')} · détectée le{' '}
                      {dateHeure(a.detecteeLe)}
                    </p>
                    <p className="mt-s-2 text-petit">
                      {Object.entries((a.details ?? {}) as Record<string, unknown>)
                        .map(([k, v]) => `${k.replace(/_/g, ' ')} : ${String(v)}`)
                        .join(' · ')}
                    </p>
                    {a.traiteeLe && (
                      <p className="mt-s-2">
                        <BadgeEtat ton="succes">Traitée{a.decision ? ` · ${a.decision}` : ''}</BadgeEtat>
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Tableau des votes */}
        <section className="mt-s-10">
          <div className="flex flex-wrap items-center justify-between gap-s-4">
            <h2 className="font-bold">Derniers votes</h2>
            <nav aria-label="Filtrer par état">
              <ul className="flex gap-s-2">
                {[
                  { cle: '', libelle: 'Tous' },
                  { cle: 'valide', libelle: 'Valides' },
                  { cle: 'invalide', libelle: 'Invalidés' },
                ].map((f) => (
                  <li key={f.cle || 'tous'}>
                    <Link
                      href={f.cle ? `/admin/competition/votes?etat=${f.cle}` : '/admin/competition/votes'}
                      aria-current={(etat ?? '') === f.cle ? 'true' : undefined}
                      className={`inline-flex min-h-cible items-center rounded-pilule px-s-5 font-bold ${
                        (etat ?? '') === f.cle
                          ? 'bg-noir text-white'
                          : 'border-2 border-gris-200 bg-white'
                      }`}
                    >
                      {f.libelle}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          <form method="post" action="/admin/actions/invalider" className="mt-s-4">
            <div className="overflow-x-auto rounded-bloc border border-gris-200 bg-white">
              <table className="w-full min-w-[860px] border-collapse">
                <caption className="sr-only">
                  Derniers votes de l’édition, avec les quatre derniers chiffres du numéro
                </caption>
                <thead>
                  <tr className="border-b border-gris-200 text-left">
                    {peutInvalider && <th scope="col" className="w-10 px-s-4 py-s-3" />}
                    {['Horodatage', 'Finaliste', 'Catégorie', 'Numéro', 'Pays', 'Source', 'Réseau', 'État'].map(
                      (t) => (
                        <th
                          key={t}
                          scope="col"
                          className="px-s-4 py-s-3 text-micro uppercase tracking-wide text-gris-600"
                        >
                          {t}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {lignes.map((l) => (
                    <tr key={l.id} className="border-b border-gris-100 last:border-0">
                      {peutInvalider && (
                        <td className="px-s-4 py-s-3">
                          {l.etat === 'valide' && (
                            <input
                              type="checkbox"
                              name="vote"
                              value={l.id}
                              aria-label={`Sélectionner le vote du ${dateHeure(l.creeLe)}`}
                              className="h-5 w-5"
                            />
                          )}
                        </td>
                      )}
                      <td className="px-s-4 py-s-3 text-petit">{dateHeure(l.creeLe)}</td>
                      <td className="px-s-4 py-s-3">
                        <span className="font-bold">{l.finaliste}</span>
                        <span className="block text-petit text-gris-600">
                          n° {String(l.numero).padStart(2, '0')}
                        </span>
                      </td>
                      <td className="px-s-4 py-s-3 text-petit">{l.categorie}</td>
                      <td className="px-s-4 py-s-3 font-mono text-petit">
                        •• {l.telephone4 ?? '••••'}
                      </td>
                      <td className="px-s-4 py-s-3 text-petit">{l.pays ?? '—'}</td>
                      <td className="px-s-4 py-s-3 text-petit">{l.canalSource ?? '—'}</td>
                      <td className="px-s-4 py-s-3 font-mono text-micro text-gris-600">
                        {l.ipTronquee ?? '—'}
                      </td>
                      <td className="px-s-4 py-s-3">
                        {l.etat === 'valide' ? (
                          <BadgeEtat ton="succes">Valide</BadgeEtat>
                        ) : (
                          <>
                            <BadgeEtat ton="alerte">Invalidé</BadgeEtat>
                            {l.motifInvalidation && (
                              <span className="mt-s-1 block text-micro text-gris-600">
                                {l.motifInvalidation}
                              </span>
                            )}
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {peutInvalider && (
              <div className="mt-s-5 rounded-bloc border-2 border-alerte bg-alerte-50 p-s-5">
                <h3 className="font-bold text-alerte-900">Invalider les votes sélectionnés</h3>
                <p className="mt-s-1 text-petit text-alerte-900">
                  Les votes ne sont jamais supprimés : ils restent, marqués invalides, avec leur
                  motif. L’opération est inscrite au journal d’audit.
                </p>

                <div className="mt-s-4 grid gap-s-4 md:grid-cols-2">
                  <div>
                    <label htmlFor="motif" className="block font-bold">
                      Motif (obligatoire)
                    </label>
                    <select
                      id="motif"
                      name="motif"
                      required
                      className="mt-s-2 min-h-[48px] w-full rounded-champ border-2 border-gris-200 bg-white px-s-3"
                    >
                      <option value="">Choisir un motif…</option>
                      {MOTIFS_INVALIDATION.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="commentaire" className="block font-bold">
                      Précision (facultative)
                    </label>
                    <input
                      id="commentaire"
                      name="commentaire"
                      className="mt-s-2 min-h-[48px] w-full rounded-champ border-2 border-gris-200 bg-white px-s-3"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="mt-s-4 min-h-[48px] rounded-pilule bg-alerte px-s-6 font-bold uppercase tracking-wide text-white"
                >
                  Invalider la sélection
                </button>
              </div>
            )}
          </form>
        </section>
      </div>
    </>
  );
}
