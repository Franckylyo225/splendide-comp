import Link from 'next/link';
import { notFound } from 'next/navigation';
import { dateHeure } from '@/lib/format/date';
import { competitionParAnnee } from '@/modules/admin/competitions';
import { etatSuppression } from '@/modules/admin/configuration';
import { LIBELLE_STATUT } from '@/modules/edition/statut';
import { OngletsCompetition } from '@/ui/admin/OngletsCompetition';
import { Bouton } from '@/ui/primitives/Button';

export const dynamic = 'force-dynamic';

/** L'onglet Configuration : les réglages de la compétition, et sa suppression.
 *
 *  Jusqu'ici une édition était figée dès l'assistant. On ne pouvait qu'ouvrir
 *  ou fermer les votes « maintenant » — ce qu'il faut le soir de la finale,
 *  et pas du tout ce qu'il faut pour décaler une ouverture d'une semaine.
 *
 *  Deux choses manquent volontairement à cet écran. **L'année** est l'adresse
 *  de la compétition, côté public comme au back-office : la changer casserait
 *  des liens déjà partagés. **Les parts public et jury** restent dans l'onglet
 *  Résultats, où l'on voit le classement se déplacer quand on les change.
 */

/** `datetime-local` attend `AAAA-MM-JJTHH:mm`. Le site vit à Abidjan (UTC+0),
 *  donc la forme ISO en UTC est exactement ce qu'il faut afficher. */
function pourChamp(date: Date | null): string {
  return date ? date.toISOString().slice(0, 16) : '';
}

type Props = {
  params: Promise<{ annee: string }>;
  searchParams: Promise<{
    ok?: string;
    e?: string;
    libelle?: string;
    ouverture?: string;
    fermeture?: string;
    plafond?: string;
    description?: string;
    lieuCeremonie?: string;
  }>;
};

export default async function Configuration({ params, searchParams }: Props) {
  const { annee } = await params;
  const saisie = await searchParams;
  const competition = await competitionParAnnee(Number(annee));
  if (!competition) notFound();

  const suppression = await etatSuppression(competition);
  const figee = competition.resultatsPubliesLe !== null;

  // Sur refus, la saisie revient telle qu'elle a été tapée ; sinon, l'état
  // enregistré. Un formulaire qui se vide sur une erreur est la façon la plus
  // sûre de faire détester un back-office.
  const valeur = {
    libelle: saisie.libelle ?? competition.libelle,
    ouverture: saisie.ouverture ?? pourChamp(competition.ouverture),
    fermeture: saisie.fermeture ?? pourChamp(competition.fermeture),
    plafond: saisie.plafond ?? String(competition.plafondVotesParIpJour),
    description: saisie.description ?? competition.description ?? '',
    lieuCeremonie: saisie.lieuCeremonie ?? competition.lieuCeremonie ?? '',
  };

  const champ =
    'mt-s-2 min-h-cible w-full rounded-champ border border-gris-300 px-s-3';

  return (
    <>
      <OngletsCompetition annee={competition.annee} actif="configuration" />

      <h2 className="mt-s-8 font-display text-titre-l">Configuration</h2>
      <p className="mt-s-2 text-petit text-gris-600">
        Édition {competition.annee} · statut actuel : {LIBELLE_STATUT[competition.statut]}.
      </p>

      {saisie.ok && (
        <p role="status" className="mt-s-5 rounded-champ bg-succes-50 p-s-4 font-bold text-succes-900">
          {saisie.ok}
        </p>
      )}
      {saisie.e && (
        <p role="alert" className="mt-s-5 rounded-champ bg-alerte-50 p-s-4 font-bold text-alerte-900">
          {saisie.e}
        </p>
      )}

      {figee ? (
        <p className="mt-s-8 rounded-champ border-2 border-dashed border-gris-300 p-s-8 text-gris-600">
          Les résultats de cette compétition sont proclamés. Elle appartient au palmarès et ne se
          modifie plus — c’est la proclamation qui tient lieu d’archivage.
        </p>
      ) : (
        <form
          method="post"
          action={`/admin/actions/competition/${competition.annee}/configuration`}
          className="mt-s-8 max-w-[720px]"
        >
          <div>
            <label htmlFor="libelle" className="block font-bold">
              Nom de la compétition
            </label>
            <input
              id="libelle"
              name="libelle"
              required
              maxLength={120}
              defaultValue={valeur.libelle}
              className={champ}
            />
            <p className="mt-s-2 text-petit text-gris-600">
              L’année ne se change pas : c’est l’adresse de la compétition, sur le site comme ici.
            </p>
          </div>

          <fieldset className="mt-s-8">
            <legend className="font-bold">Fenêtre de vote</legend>
            <p className="mt-s-2 text-petit text-gris-600">
              Heure d’Abidjan. Le statut se déduit de ces deux dates : les votes s’ouvrent et se
              ferment seuls, le moment venu. Laissez les deux vides pour remettre la compétition en
              brouillon.
            </p>

            <div className="mt-s-4 grid gap-s-5 md:grid-cols-2">
              <div>
                <label htmlFor="ouverture" className="block font-bold">
                  Ouverture des votes
                </label>
                <input
                  id="ouverture"
                  name="ouverture"
                  type="datetime-local"
                  defaultValue={valeur.ouverture}
                  className={champ}
                />
              </div>
              <div>
                <label htmlFor="fermeture" className="block font-bold">
                  Fermeture des votes
                </label>
                <input
                  id="fermeture"
                  name="fermeture"
                  type="datetime-local"
                  defaultValue={valeur.fermeture}
                  className={champ}
                />
              </div>
            </div>

            {/* Le sélecteur de date suit la langue du navigateur : en anglais,
                il écrit 12/29/2026. La fenêtre enregistrée est donc rappelée
                en toutes lettres, pour qu'on ne se trompe jamais de mois. */}
            <p className="mt-s-4 text-petit text-gris-600">
              Enregistré :{' '}
              {competition.ouverture ? (
                <strong>
                  du {dateHeure(competition.ouverture)}
                  {competition.fermeture ? ` au ${dateHeure(competition.fermeture)}` : ', sans fermeture'}
                </strong>
              ) : (
                <strong>aucune fenêtre</strong>
              )}
              .
            </p>

            {suppression.votes > 0 && (
              <p className="mt-s-4 rounded-champ bg-avert-50 p-s-4 text-petit text-avert-900">
                Cette compétition porte déjà {suppression.votes.toLocaleString('fr-FR')} voix.
                Déplacer la fenêtre n’en efface aucune : les voix déjà exprimées restent, seule la
                possibilité de voter change.
              </p>
            )}
          </fieldset>

          <div className="mt-s-8">
            <label htmlFor="plafond" className="block font-bold">
              Plafond de votes par adresse IP et par jour
            </label>
            <input
              id="plafond"
              name="plafond"
              type="number"
              min={1}
              max={10000}
              required
              defaultValue={valeur.plafond}
              className="mt-s-2 min-h-cible w-[160px] rounded-champ border border-gris-300 px-s-3"
            />
            <p className="mt-s-2 text-petit text-gris-600">
              Chez un opérateur mobile ivoirien, des milliers d’abonnés partagent une même adresse :
              un plafond trop bas priverait de vote toutes les votantes d’un même réseau. Il est
              publié tel quel dans le règlement des votes.
            </p>
          </div>

          <div className="mt-s-8">
            <label htmlFor="description" className="block font-bold">
              Description de l’édition
            </label>
            <textarea
              id="description"
              name="description"
              rows={6}
              defaultValue={valeur.description}
              className="mt-s-2 w-full rounded-champ border border-gris-300 p-s-3"
            />
            <p className="mt-s-2 text-petit text-gris-600">
              Texte libre, affiché sur la page publique de l’édition : les zones concernées, les
              étapes, le calendrier.
            </p>
          </div>

          <div className="mt-s-8">
            <label htmlFor="lieuCeremonie" className="block font-bold">
              Lieu de la cérémonie <span className="font-normal text-gris-600">(facultatif)</span>
            </label>
            <input
              id="lieuCeremonie"
              name="lieuCeremonie"
              maxLength={160}
              defaultValue={valeur.lieuCeremonie}
              className={champ}
            />
          </div>

          <Bouton type="submit" className="mt-s-8">
            Enregistrer les réglages
          </Bouton>

          <p className="mt-s-5 text-petit text-gris-600">
            Les parts du public et du jury se règlent dans l’onglet{' '}
            <Link
              href={`/admin/competition/${competition.annee}/resultats`}
              className="font-bold text-rose-600 underline"
            >
              Résultats
            </Link>
            , où l’on voit le classement se déplacer quand on les change.
          </p>
        </form>
      )}

      {/* Supprimer : réservé à ce qui n'a jamais existé publiquement. */}
      <section
        aria-label="Supprimer la compétition"
        className="mt-s-12 rounded-champ border border-gris-200 bg-gris-50 p-s-5"
      >
        <h3 className="font-bold">Supprimer la compétition</h3>

        {suppression.obstacle ? (
          <p className="mt-s-2 text-petit text-gris-600">{suppression.obstacle}</p>
        ) : (
          <>
            <p className="mt-s-2 text-petit text-gris-600">
              Définitif. Seront effacés : {suppression.finalistes} finaliste
              {suppression.finalistes > 1 ? 's' : ''}, {suppression.categories} catégorie
              {suppression.categories > 1 ? 's' : ''}, {suppression.prix} prix, ainsi que les textes
              de l’édition. Les fiches des candidates elles-mêmes restent : elles peuvent
              participer à une autre édition.
            </p>
            <form
              method="post"
              action={`/admin/actions/competition/${competition.annee}/supprimer`}
              className="mt-s-4 flex flex-wrap items-end gap-s-3"
            >
              <div>
                <label htmlFor="suppression" className="block font-bold">
                  Saisissez SUPPRIMER
                </label>
                <input
                  id="suppression"
                  name="confirmation"
                  required
                  autoComplete="off"
                  className="mt-s-2 min-h-cible w-[200px] rounded-champ border border-gris-300 px-s-3"
                />
              </div>
              <Bouton type="submit" taille="compact" variante="danger">
                Supprimer définitivement
              </Bouton>
            </form>
          </>
        )}
      </section>
    </>
  );
}
