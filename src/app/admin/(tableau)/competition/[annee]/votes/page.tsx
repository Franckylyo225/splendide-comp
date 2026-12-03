import { notFound } from 'next/navigation';
import { AlertTriangle } from 'lucide-react';
import {
  anomaliesOuvertes,
  classementEnDirect,
  competitionParAnnee,
  totalVotesDuJour,
  votesParJour,
} from '@/modules/admin/competitions';
import { listerVotes, MOTIFS_INVALIDATION } from '@/modules/admin/votes';
import { OngletsCompetition } from '@/ui/admin/OngletsCompetition';
import { Bouton, LienBouton } from '@/ui/primitives/Button';

export const dynamic = 'force-dynamic';

/** L'onglet Votes : qui mène, et rien d'anormal ?
 *
 *  Aucune mise en cache. Pendant la finale, l'équipe doit voir ce qui se passe
 *  maintenant — un chiffre d'il y a une minute pousse à recharger deux fois.
 */

function formaterJour(jour: string): string {
  return new Date(jour + 'T12:00:00Z').toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
  });
}

type Props = {
  params: Promise<{ annee: string }>;
  searchParams: Promise<{ examiner?: string; ok?: string; e?: string }>;
};

export default async function Votes({ params, searchParams }: Props) {
  const { annee } = await params;
  const { examiner, ok, e } = await searchParams;
  const competition = await competitionParAnnee(Number(annee));
  if (!competition) notFound();

  const [classements, serie, aujourdhui, anomalies] = await Promise.all([
    classementEnDirect(competition.id),
    votesParJour(competition.id),
    totalVotesDuJour(competition.id),
    anomaliesOuvertes(competition.id),
  ]);

  // Les voix d'une finaliste, quand on demande à les examiner. C'est une
  // adresse, pas une fenêtre : le lien se partage et se recharge.
  const aExaminer = examiner
    ? await listerVotes({ editionId: competition.id, participationId: examiner, limite: 60 })
    : [];
  const nomExamine = classements
    .flatMap((c) => c.lignes)
    .find((l) => l.participationId === examiner);

  const total = classements.reduce((n, c) => n + c.total, 0);
  const maximum = Math.max(1, ...serie.map((j) => j.n));
  const ouverts = competition.statut === 'votes_ouverts';

  return (
    <>
      <OngletsCompetition annee={competition.annee} actif="votes" />

      <div className="mt-s-8 flex flex-wrap items-start justify-between gap-s-4">
        <div>
          <h2 className="font-display text-titre-l">Votes</h2>
          <p className="mt-s-2 text-petit text-gris-600">
            {total.toLocaleString('fr-FR')} voix au total, dont{' '}
            {aujourdhui.toLocaleString('fr-FR')} aujourd’hui.
          </p>
        </div>

        {/* Un seul bouton, celui qui a du sens maintenant. L'autre action n'est
            pas grisée : elle n'est pas là. */}
        <form method="post" action={`/admin/actions/votes/${competition.annee}`}>
          <input type="hidden" name="action" value={ouverts ? 'fermer' : 'ouvrir'} />
          <Bouton type="submit" taille="compact" variante={ouverts ? 'danger' : 'primaire'}>
            {ouverts ? 'Fermer les votes maintenant' : 'Ouvrir les votes maintenant'}
          </Bouton>
        </form>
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

      {anomalies.length > 0 && (
        <section className="mt-s-8 rounded-champ border-2 border-avert bg-avert-50 p-s-5">
          <h3 className="flex items-center gap-s-2 font-bold text-avert-900">
            <AlertTriangle size={18} strokeWidth={2} aria-hidden="true" />
            {anomalies.length} anomalie{anomalies.length > 1 ? 's' : ''} à regarder
          </h3>
          <ul className="mt-s-3 space-y-s-3 text-petit text-avert-900">
            {anomalies.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-s-3">
                <span>
                  <span className="font-bold">
                    {a.numero ? `Finaliste ${a.numero}` : 'Édition entière'}
                  </span>{' '}
                  — {a.type.replace(/_/g, ' ')} (score {Number(a.score).toFixed(1)})
                </span>
                {a.participation_id && (
                  <LienBouton
                    href={`?examiner=${a.participation_id}`}
                    taille="compact"
                    variante="secondaire"
                  >
                    Examiner ses voix
                  </LienBouton>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Examiner les voix d'une finaliste, et en invalider.
          Un vote invalidé reste en base, marqué et motivé : c'est ce qui rend
          le résultat défendable si quelqu'un le conteste. */}
      {examiner && (
        <section
          aria-label="Examiner les voix"
          className="mt-s-8 rounded-champ border border-gris-200 bg-white p-s-5 shadow-carte"
        >
          <div className="flex flex-wrap items-start justify-between gap-s-3">
            <h3 className="font-display text-titre-m">
              Voix de {nomExamine ? `${nomExamine.prenom} ${nomExamine.nom}` : 'cette finaliste'}
            </h3>
            <LienBouton
              href={`/admin/competition/${competition.annee}/votes`}
              taille="compact"
              variante="secondaire"
            >
              Fermer
            </LienBouton>
          </div>

          {aExaminer.length === 0 ? (
            <p className="mt-s-4 text-gris-600">Aucune voix à examiner.</p>
          ) : (
            <form method="post" action="/admin/actions/invalider" className="mt-s-5">
              <fieldset>
                <legend className="font-bold">Voix à invalider</legend>
                <ul className="mt-s-3 max-h-[320px] space-y-s-2 overflow-y-auto">
                  {aExaminer.map((v) => (
                    <li key={v.id} className="flex items-start gap-s-3">
                      <input
                        id={`vote-${v.id}`}
                        type="checkbox"
                        name="vote"
                        value={v.id}
                        disabled={v.etat !== 'valide'}
                        className="mt-s-2 size-5 shrink-0"
                      />
                      <label htmlFor={`vote-${v.id}`} className="text-petit">
                        <span className="font-bold">{v.jourVote}</span> ·{' '}
                        {v.creeLe.toLocaleTimeString('fr-FR', { timeZone: 'Africa/Abidjan' })} ·{' '}
                        {v.ipTronquee ?? 'IP inconnue'} · {v.canalSource ?? 'direct'}
                        {v.etat !== 'valide' && (
                          <span className="ml-s-2 text-alerte-900">
                            déjà invalidée — {v.motifInvalidation}
                          </span>
                        )}
                      </label>
                    </li>
                  ))}
                </ul>
              </fieldset>

              <div className="mt-s-5 grid gap-s-4 md:grid-cols-2">
                <div>
                  <label htmlFor="motif" className="block font-bold">
                    Motif
                  </label>
                  <select
                    id="motif"
                    name="motif"
                    required
                    className="mt-s-2 min-h-cible w-full rounded-champ border border-gris-300 px-s-3"
                  >
                    <option value="">Choisir…</option>
                    {MOTIFS_INVALIDATION.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="commentaire" className="block font-bold">
                    Précision (facultatif)
                  </label>
                  <input
                    id="commentaire"
                    name="commentaire"
                    maxLength={200}
                    className="mt-s-2 min-h-cible w-full rounded-champ border border-gris-300 px-s-3"
                  />
                </div>
              </div>

              <Bouton type="submit" taille="compact" variante="danger" className="mt-s-5">
                Invalider les voix cochées
              </Bouton>
              <p className="mt-s-3 text-petit text-gris-600">
                Les voix invalidées restent en base, marquées et motivées. Le compteur suit.
              </p>
            </form>
          )}
        </section>
      )}

      {/* Courbe des votes par jour : c'est là qu'un pic anormal se voit. */}
      {serie.length > 0 && (
        <section className="mt-s-8">
          <h3 className="font-bold">Votes par jour</h3>
          <ul className="mt-s-4 flex items-end gap-s-2 overflow-x-auto pb-s-2">
            {serie.map((j) => (
              <li key={j.jour} className="flex w-[52px] shrink-0 flex-col items-center gap-s-2">
                <span className="text-micro font-bold text-gris-600">{j.n}</span>
                <div
                  className={j.estPic ? 'w-full rounded-t bg-alerte' : 'w-full rounded-t bg-rose-500'}
                  style={{ height: `${Math.max(4, Math.round((j.n / maximum) * 120))}px` }}
                  role="img"
                  aria-label={`${formaterJour(j.jour)} : ${j.n} voix${j.estPic ? ', pic anormal' : ''}`}
                />
                <span className="text-micro text-gris-600">{formaterJour(j.jour)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-s-2 text-petit text-gris-600">
            Une barre rouge signale plus du double de la médiane des autres jours. C’est un repère
            pour l’œil, pas une décision.
          </p>
        </section>
      )}

      {/* Classement par catégorie : c'est dans sa catégorie qu'une finaliste
          est classée, donc le pourcentage est celui de sa catégorie. */}
      {classements.length === 0 ? (
        <p className="mt-s-8 rounded-champ border-2 border-dashed border-gris-300 p-s-8 text-center text-gris-600">
          Aucune finaliste pour l’instant. Ajoutez-les dans l’onglet Finalistes.
        </p>
      ) : (
        classements.map((cat) => (
          <section key={cat.categorieId} className="mt-s-10">
            <h3 className="font-bold">
              {cat.categorie}{' '}
              <span className="font-normal text-gris-600">
                · {cat.total.toLocaleString('fr-FR')} voix
              </span>
            </h3>

            <div className="mt-s-4 overflow-x-auto">
              <table className="w-full min-w-[480px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-gris-200 text-petit text-gris-600">
                    <th scope="col" className="py-s-2 pr-s-3 font-bold">
                      Rang
                    </th>
                    <th scope="col" className="py-s-2 pr-s-3 font-bold">
                      Finaliste
                    </th>
                    <th scope="col" className="py-s-2 pr-s-3 text-right font-bold">
                      Voix
                    </th>
                    <th scope="col" className="py-s-2 text-right font-bold">
                      Part
                    </th>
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
                        <span className="ml-s-2 text-petit text-gris-600">n° {l.numero}</span>
                      </td>
                      <td className="py-s-3 pr-s-3 text-right font-bold">
                        {l.votes.toLocaleString('fr-FR')}
                      </td>
                      <td className="py-s-3 text-right text-gris-600">{l.pourcentage} %</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))
      )}
    </>
  );
}
