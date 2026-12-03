import { notFound } from 'next/navigation';
import {
  categoriesDe,
  classementFinal,
  competitionParAnnee,
  finalistesDe,
} from '@/modules/admin/competitions';
import { prerequis, prixAvecLaureates } from '@/modules/results/calcul';
import { OngletsCompetition } from '@/ui/admin/OngletsCompetition';
import { FichePrix, PanneauPrix, type PrixAffiche } from '@/ui/admin/PanneauPrix';
import { Bouton } from '@/ui/primitives/Button';

export const dynamic = 'force-dynamic';

/** L'onglet Résultats : saisir les notes, régler les parts, lire le classement.
 *
 *  Le classement n'est **pas stocké** tant que les résultats ne sont pas
 *  proclamés : il se recalcule à chaque affichage. L'équipe voit donc l'effet
 *  d'une note ou d'une part aussitôt, sans bouton « recalculer » à chercher.
 *
 *  L'attribution des prix et la proclamation arrivent à l'étape suivante.
 */

type Props = {
  params: Promise<{ annee: string }>;
  searchParams: Promise<{
    ok?: string;
    e?: string;
    prix?: string;
    supprimerPrix?: string;
  }>;
};

export default async function Resultats({ params, searchParams }: Props) {
  const { annee } = await params;
  const { ok, e, prix: prixDemande, supprimerPrix } = await searchParams;

  const competition = await competitionParAnnee(Number(annee));
  if (!competition) notFound();

  const [finalistes, classements, categories, prixEtLaureates, conditions] = await Promise.all([
    finalistesDe(competition.id),
    classementFinal(competition),
    categoriesDe(competition.id),
    prixAvecLaureates(competition.id),
    prerequis(competition.id),
  ]);

  const notees = finalistes.filter((f) => f.noteJurySur20 !== null).length;
  const proclames = competition.resultatsPubliesLe !== null;
  const base = `/admin/competition/${competition.annee}/resultats`;

  const prixAffiches: PrixAffiche[] = prixEtLaureates.map(({ prix, categorie, laureates }) => ({
    id: prix.id,
    nom: prix.nom,
    montantFcfa: prix.montantFcfa,
    modeAttribution: prix.modeAttribution,
    categorieId: prix.categorieId,
    laureateChoisieId: prix.laureateChoisieId,
    description: prix.description,
    categorie,
    laureates: laureates.map((l) => ({
      participationId: l.participationId,
      prenom: l.prenom,
      nom: l.nom,
      scoreFinal: l.scoreFinal,
    })),
  }));

  const prixEnEdition =
    prixDemande && prixDemande !== 'nouveau'
      ? (prixAffiches.find((p) => p.id === prixDemande) ?? null)
      : null;
  const ficheOuverte = !proclames && Boolean(prixDemande);
  const prixEnSuppression = supprimerPrix
    ? (prixAffiches.find((p) => p.id === supprimerPrix) ?? null)
    : null;

  const peutProclamer = !proclames && conditions.every((c) => c.satisfait);

  return (
    <>
      <OngletsCompetition annee={competition.annee} actif="resultats" />

      <div className="mt-s-8">
        <h2 className="font-display text-titre-l">Résultats</h2>
        <p className="mt-s-2 text-petit text-gris-600">
          {notees} note{notees > 1 ? 's' : ''} du jury saisie{notees > 1 ? 's' : ''} sur{' '}
          {finalistes.length} finaliste{finalistes.length > 1 ? 's' : ''}.
          {proclames ? ' Les résultats sont proclamés : plus rien ne bouge.' : ''}
        </p>
      </div>

      {ok && (
        <p role="status" className="mt-s-5 rounded-champ bg-succes-50 p-s-4 font-bold text-succes-900">
          {ok}
        </p>
      )}
      {e && (
        <p role="alert" className="mt-s-5 rounded-champ bg-alerte-50 p-s-4 font-bold text-alerte-900">
          {e}
        </p>
      )}

      {/* Les deux parts. Elles doivent faire 100 % : la base le vérifie, et
          l'écran le dit avant d'envoyer. */}
      <section className="mt-s-8 rounded-champ border border-gris-200 bg-white p-s-5 shadow-carte">
        <h3 className="font-bold">Poids du public et du jury</h3>
        <form
          method="post"
          action={`/admin/actions/resultats/${competition.annee}/parts`}
          className="mt-s-4 flex flex-wrap items-end gap-s-5"
        >
          <div>
            <label htmlFor="partPublic" className="block font-bold">
              Part du public
            </label>
            <div className="mt-s-2 flex items-center gap-s-2">
              <input
                id="partPublic"
                name="partPublic"
                type="number"
                min={0}
                max={100}
                step={1}
                required
                disabled={proclames}
                defaultValue={Math.round(competition.partPublic * 100)}
                className="min-h-cible w-[110px] rounded-champ border border-gris-300 px-s-3"
              />
              <span className="font-bold">%</span>
            </div>
          </div>

          <div>
            <label htmlFor="partJury" className="block font-bold">
              Part du jury
            </label>
            <div className="mt-s-2 flex items-center gap-s-2">
              <input
                id="partJury"
                name="partJury"
                type="number"
                min={0}
                max={100}
                step={1}
                required
                disabled={proclames}
                defaultValue={Math.round(competition.partJury * 100)}
                className="min-h-cible w-[110px] rounded-champ border border-gris-300 px-s-3"
              />
              <span className="font-bold">%</span>
            </div>
          </div>

          {!proclames && (
            <Bouton type="submit" taille="compact" variante="secondaire">
              Enregistrer les parts
            </Bouton>
          )}
        </form>
        <p className="mt-s-3 text-petit text-gris-600">
          Les deux parts doivent faire 100 % ensemble. Le classement se recalcule aussitôt.
        </p>
      </section>

      {/* Les notes du jury : un champ par finaliste.
          Pas dans un tableau en défilement — à 360 px, un champ à largeur fixe
          dans une cellule déjoue le confinement du conteneur et fait déborder
          la page entière. Une liste de cartes, donc. */}
      <section className="mt-s-10">
        <h3 className="font-bold">Notes du jury</h3>
        <p className="mt-s-2 text-petit text-gris-600">
          Les jurés transmettent leurs notes à l’équipe, qui les saisit ici. Une note sur 20, au
          centième si besoin.
        </p>

        {finalistes.length === 0 ? (
          <p className="mt-s-5 rounded-champ border-2 border-dashed border-gris-300 p-s-8 text-center text-gris-600">
            Aucune finaliste. Ajoutez-les dans l’onglet Finalistes.
          </p>
        ) : (
          <form method="post" action={`/admin/actions/resultats/${competition.annee}/notes`}>
            <ul className="mt-s-5 grid gap-s-3 md:grid-cols-2 xl:grid-cols-3">
              {finalistes.map((f) => (
                <li
                  key={f.participationId}
                  className="flex items-center justify-between gap-s-4 rounded-champ border border-gris-200 bg-white p-s-4"
                >
                  <label htmlFor={`note-${f.participationId}`} className="min-w-0">
                    <span className="block truncate font-bold">
                      {f.prenom} {f.nom}
                    </span>
                    <span className="block text-petit text-gris-600">
                      n° {f.numero} · {f.categorie ?? 'sans catégorie'}
                    </span>
                  </label>
                  <div className="flex shrink-0 items-center gap-s-2">
                    <input
                      id={`note-${f.participationId}`}
                      name={`note-${f.participationId}`}
                      type="number"
                      min={0}
                      max={20}
                      step={0.01}
                      inputMode="decimal"
                      disabled={proclames}
                      defaultValue={f.noteJurySur20 ?? ''}
                      className="min-h-cible w-[92px] rounded-champ border border-gris-300 px-s-3 text-right"
                    />
                    <span className="text-petit font-bold text-gris-600">/ 20</span>
                  </div>
                </li>
              ))}
            </ul>

            {!proclames && (
              <Bouton type="submit" taille="compact" className="mt-s-5">
                Enregistrer les notes
              </Bouton>
            )}
          </form>
        )}
      </section>

      {/* Le classement, recalculé à l'affichage. */}
      {classements.map((cat) => (
        <section key={cat.categorieId} className="mt-s-10">
          <h3 className="font-bold">Classement · {cat.categorie}</h3>
          <div className="mt-s-4 overflow-x-auto">
            <table className="w-full min-w-[620px] border-collapse text-left">
              <thead>
                <tr className="border-b border-gris-200 text-petit text-gris-600">
                  <th scope="col" className="py-s-2 pr-s-3 font-bold">Rang</th>
                  <th scope="col" className="py-s-2 pr-s-3 font-bold">Finaliste</th>
                  <th scope="col" className="py-s-2 pr-s-3 text-right font-bold">Voix</th>
                  <th scope="col" className="py-s-2 pr-s-3 text-right font-bold">Public</th>
                  <th scope="col" className="py-s-2 pr-s-3 text-right font-bold">Jury</th>
                  <th scope="col" className="py-s-2 text-right font-bold">Total / 20</th>
                </tr>
              </thead>
              <tbody>
                {cat.lignes.map((l) => (
                  <tr key={l.participationId} className="border-b border-gris-100">
                    <td className="py-s-3 pr-s-3 font-display text-titre-m">{l.rang}</td>
                    <td className="py-s-3 pr-s-3">
                      <span className="font-bold">
                        {l.prenom} {l.nom}
                      </span>
                      {/* Un grand écart entre les deux jugements mérite un regard. */}
                      {Math.abs(l.rangPublic - l.rangJury) >= 3 && (
                        <span className="ml-s-2 text-petit text-avert-900">
                          écart public/jury
                        </span>
                      )}
                    </td>
                    <td className="py-s-3 pr-s-3 text-right">{l.votes.toLocaleString('fr-FR')}</td>
                    <td className="py-s-3 pr-s-3 text-right text-gris-600">{l.pointsPublic}</td>
                    <td className="py-s-3 pr-s-3 text-right text-gris-600">
                      {l.noteJurySur20 === null ? '—' : l.pointsJury}
                    </td>
                    <td className="py-s-3 text-right font-bold">{l.scoreFinal}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      <PanneauPrix
        base={base}
        prix={prixAffiches}
        enSuppression={prixEnSuppression}
        gele={proclames}
      />

      {ficheOuverte && (
        <FichePrix
          base={base}
          prix={prixEnEdition}
          categories={categories.map((c) => ({ id: c.id, nom: c.nom }))}
          finalistes={finalistes.map((f) => ({
            participationId: f.participationId,
            prenom: f.prenom,
            nom: f.nom,
            numero: f.numero,
          }))}
        />
      )}

      {/* La proclamation : définitive, et donc protégée par trois conditions
          bloquantes et un mot à saisir. */}
      <section className="mt-s-12 rounded-champ border-2 border-nuit-900 bg-white p-s-5">
        <h3 className="font-display text-titre-l">Proclamer les résultats</h3>

        {proclames ? (
          <p className="mt-s-3 text-gris-700">
            Proclamés le{' '}
            <strong>
              {competition.resultatsPubliesLe!.toLocaleDateString('fr-FR', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </strong>
            . Les scores sont figés : la page publique les lit, elle ne recalcule rien.
          </p>
        ) : (
          <>
            <p className="mt-s-3 text-gris-700">
              La proclamation fige le classement et le publie. Elle est <strong>définitive</strong>.
            </p>

            <ul className="mt-s-5 space-y-s-3">
              {conditions.map((c) => (
                <li key={c.cle} className="flex items-start gap-s-3">
                  <span
                    aria-hidden="true"
                    className={
                      c.satisfait
                        ? 'mt-1 size-5 shrink-0 rounded-full bg-succes'
                        : 'mt-1 size-5 shrink-0 rounded-full border-2 border-avert bg-avert-50'
                    }
                  />
                  <span>
                    <span className="font-bold">
                      {c.libelle} {c.satisfait ? '— fait' : '— à faire'}
                    </span>
                    <span className="block text-petit text-gris-600">{c.detail}</span>
                  </span>
                </li>
              ))}
            </ul>

            <form
              method="post"
              action={`/admin/actions/resultats/${competition.annee}/publier`}
              className="mt-s-6 flex flex-wrap items-end gap-s-4"
            >
              <div>
                <label htmlFor="confirmation" className="block font-bold">
                  Saisissez PUBLIER pour confirmer
                </label>
                <input
                  id="confirmation"
                  name="confirmation"
                  required
                  autoComplete="off"
                  disabled={!peutProclamer}
                  className="mt-s-2 min-h-cible w-[220px] rounded-champ border border-gris-300 px-s-3 disabled:bg-gris-50"
                />
              </div>
              <Bouton type="submit" taille="compact" variante="sombre" disabled={!peutProclamer}>
                Publier les résultats
              </Bouton>
            </form>

            {!peutProclamer && (
              <p className="mt-s-3 text-petit text-gris-600">
                Les trois conditions ci-dessus doivent être remplies.
              </p>
            )}
          </>
        )}
      </section>

      <p className="mt-s-10 text-petit text-gris-700">
        Tant que les résultats ne sont pas proclamés, ce classement n’est écrit nulle part : il se
        recalcule à chaque affichage.
      </p>
    </>
  );
}
