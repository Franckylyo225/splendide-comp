import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Check, X } from 'lucide-react';
import { formatFcfa } from '@/lib/format/money';
import { aLeDroit, sessionAdmin } from '@/modules/admin/auth';
import { demandesNonTraitees, editionPilotee } from '@/modules/admin/tableau-de-bord';
import { calculerClassements, classementPublic, prerequis } from '@/modules/results/calcul';
import { AdminNav, TitreAdmin } from '@/ui/admin/AdminNav';
import { EnTeteCompetition } from '@/ui/admin/EnTeteCompetition';
import { BadgeEtat } from '@/ui/primitives/Badge';

export const metadata: Metadata = { title: 'Résultats', robots: { index: false } };
export const dynamic = 'force-dynamic';

const pourcent = (v: number) => `${(v * 100).toFixed(1).replace('.', ',')} %`;

export default async function PageResultats({
  searchParams,
}: {
  searchParams: Promise<{ e?: string; publies?: string }>;
}) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');

  const { e, publies } = await searchParams;
  const pilotee = await editionPilotee();
  if (!pilotee) redirect('/admin');
  const edition = pilotee.edition;

  const [classements, public100, controles, demandes] = await Promise.all([
    calculerClassements(edition.id),
    classementPublic(edition.id),
    prerequis(edition.id),
    demandesNonTraitees(),
  ]);

  const peutPublier = aLeDroit(session.role, 'publierResultats');
  const tousSatisfaits = controles.every((c) => c.satisfait);
  const dejaPublies = edition.resultatsPubliesLe !== null;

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
        compteurs={{ demandes }}
      />

      <div className="min-w-0 flex-1 p-s-6 md:p-s-10">
        <EnTeteCompetition actif="resultats" />
        <TitreAdmin
          titre="Résultats"
          sousTitre={`Pondération de l’édition : jury ${Math.round(Number(edition.poidsJury) * 100)} %, public ${Math.round(Number(edition.poidsPublic) * 100)} %, ventes ${Math.round(Number(edition.poidsCa) * 100)} %`}
        />

        {e && (
          <p role="alert" className="mt-s-5 rounded-champ bg-alerte-50 p-s-4 text-alerte-900">
            {e === 'confirmation'
              ? 'Rien n’a été publié : le mot PUBLIER n’a pas été saisi correctement.'
              : e === 'droit'
                ? 'Seul le super-admin publie les résultats.'
                : e}
          </p>
        )}
        {publies && (
          <p className="mt-s-5 rounded-champ bg-succes-50 p-s-4 text-succes-900">
            {publies} lauréate(s) publiée(s). Le palmarès public est à jour et la racine du journal
            d’audit a été enregistrée.
          </p>
        )}

        {/* Prérequis */}
        <section className="mt-s-8 rounded-bloc border border-gris-200 bg-white p-s-6">
          <h2 className="font-bold">Avant de publier</h2>
          <ul className="mt-s-4 space-y-s-3">
            {controles.map((c) => (
              <li key={c.cle} className="flex gap-s-3">
                {c.satisfait ? (
                  <Check size={20} strokeWidth={2.5} className="mt-1 shrink-0 text-succes" aria-hidden="true" />
                ) : (
                  <X size={20} strokeWidth={2.5} className="mt-1 shrink-0 text-alerte" aria-hidden="true" />
                )}
                <span>
                  <span className="block font-bold">{c.libelle}</span>
                  <span className="block text-petit text-gris-600">{c.detail}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* Classements */}
        {classements.map((c) => (
          <section key={c.categorieId} className="mt-s-8">
            <h2 className="font-bold">
              Classement · <span className="text-rose-600">{c.categorie}</span>
            </h2>
            <div className="mt-s-3 overflow-x-auto rounded-bloc border border-gris-200 bg-white">
              <table className="w-full min-w-[840px] border-collapse">
                <caption className="sr-only">
                  Classement provisoire de la catégorie {c.categorie}
                </caption>
                <thead>
                  <tr className="border-b border-gris-200 text-left">
                    {['Rang', 'Finaliste', 'Jury', 'Public', 'Ventes', 'Score', 'Écart public/jury', 'Jurés'].map(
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
                  {c.lignes.map((l) => {
                    const ecart = Math.abs(l.rangPublic - l.rangJury);
                    return (
                      <tr key={l.participationId} className="border-b border-gris-100 last:border-0">
                        <td className="px-s-4 py-s-3 font-display text-titre-m">{l.rang}</td>
                        <td className="px-s-4 py-s-3">
                          <span className="font-bold">
                            {l.prenom} {l.nom}
                          </span>
                          <span className="block text-petit text-gris-600">
                            n° {String(l.numero).padStart(2, '0')}
                            {l.caFcfa !== null ? ` · ${formatFcfa(l.caFcfa)}` : ' · CA non saisi'}
                          </span>
                        </td>
                        <td className="px-s-4 py-s-3">{pourcent(l.scoreJury)}</td>
                        <td className="px-s-4 py-s-3">
                          {pourcent(l.scorePublic)}
                          <span className="block text-micro text-gris-600">
                            {l.votes.toLocaleString('fr-FR')} voix
                          </span>
                        </td>
                        <td className="px-s-4 py-s-3">{pourcent(l.scoreCa)}</td>
                        <td className="px-s-4 py-s-3 font-display text-titre-m">
                          {l.scoreFinal.toFixed(3).replace('.', ',')}
                        </td>
                        <td className="px-s-4 py-s-3">
                          {ecart >= 3 ? (
                            <BadgeEtat ton="avert">
                              {l.rangPublic}ᵉ / {l.rangJury}ᵉ
                            </BadgeEtat>
                          ) : (
                            <span className="text-petit text-gris-600">
                              {l.rangPublic}ᵉ / {l.rangJury}ᵉ
                            </span>
                          )}
                        </td>
                        <td className="px-s-4 py-s-3 text-petit">
                          {l.nbJures}
                          {l.ecartTypeJury > 0 && (
                            <span className="block text-micro text-gris-600">
                              σ {l.ecartTypeJury.toFixed(1).replace('.', ',')}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ))}

        {/* Prix 100 % public */}
        {public100.length > 0 && (
          <section className="mt-s-8 rounded-bloc border border-gris-200 bg-white p-s-6">
            <h2 className="font-bold">Prix décidé à 100 % par le public</h2>
            <ol className="mt-s-4 space-y-s-2">
              {public100.slice(0, 3).map((l, i) => (
                <li key={l.participationId} className="flex justify-between gap-s-3">
                  <span>
                    <span className="text-gris-600">{i + 1}. </span>
                    <span className="font-bold">
                      {l.prenom} {l.nom}
                    </span>
                  </span>
                  <span className="font-display text-titre-m">
                    {l.votes.toLocaleString('fr-FR')}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* Publication */}
        <section className="mt-s-10 rounded-bloc border-2 border-rose-500 p-s-6">
          <h2 className="font-display text-display-s">Publier les résultats</h2>
          <p className="mesure mt-s-3">
            La publication fige les scores, inscrit la racine du journal d’audit, bascule le site en
            phase « résultats » et met le palmarès en ligne. Les valeurs publiées ne sont plus
            recalculées.
          </p>

          {dejaPublies && (
            <p className="mt-s-4">
              <BadgeEtat ton="succes">Résultats déjà publiés</BadgeEtat>
            </p>
          )}

          {!peutPublier ? (
            <p className="mt-s-4 text-gris-600">Seul le super-admin peut publier.</p>
          ) : (
            <form method="post" action="/admin/actions/publier" className="mt-s-5">
              <input type="hidden" name="editionId" value={edition.id} />
              <label htmlFor="confirmation" className="block font-bold">
                Saisissez PUBLIER pour confirmer
              </label>
              <input
                id="confirmation"
                name="confirmation"
                autoComplete="off"
                placeholder="PUBLIER"
                className="mt-s-2 min-h-[48px] w-full max-w-[280px] rounded-champ border-2 border-gris-200 px-s-4 font-bold uppercase tracking-wide outline-none focus:border-rose-600"
              />
              <button
                type="submit"
                disabled={!tousSatisfaits}
                className="ml-s-3 min-h-[48px] rounded-pilule bg-rose-500 px-s-6 font-bold uppercase tracking-wide text-white disabled:bg-gris-200 disabled:text-gris-600"
              >
                {dejaPublies ? 'Republier' : 'Publier'}
              </button>
              {!tousSatisfaits && (
                <p className="mt-s-3 text-petit text-gris-600">
                  Les trois conditions ci-dessus doivent être remplies.
                </p>
              )}
            </form>
          )}
        </section>
      </div>
    </>
  );
}
