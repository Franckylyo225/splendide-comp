import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { aLeDroit, sessionAdmin } from '@/modules/admin/auth';
import { demandesNonTraitees, editionPilotee } from '@/modules/admin/tableau-de-bord';
import { anneeProposee, editionPrecedente } from '@/modules/admin/nouvelle-edition';
import { AdminNav, TitreAdmin } from '@/ui/admin/AdminNav';
import { EnTeteCompetition } from '@/ui/admin/EnTeteCompetition';

export const metadata: Metadata = { title: 'Nouvelle édition', robots: { index: false } };
export const dynamic = 'force-dynamic';

const CHAMP =
  'mt-s-2 min-h-[48px] w-full rounded-champ border-2 border-gris-200 bg-white px-s-3';

/** Création d'une édition.
 *
 *  Un seul écran, et des valeurs déjà remplies : l'équipe arrive ici une fois
 *  par an, en février, avec autre chose à faire que de retaper une
 *  configuration qui ne change pas. Tout ce qui est repris de l'édition
 *  précédente est coché par défaut et nommé explicitement, et l'édition créée
 *  reste invisible du public jusqu'à sa mise en ligne. */
export default async function PageNouvelleEdition({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');
  if (!aLeDroit(session.role, 'configurerEdition')) redirect('/admin/competition/editions?e=droit');

  const { e } = await searchParams;
  const pilotee = await editionPilotee();
  const precedente = await editionPrecedente();
  const annee = await anneeProposee();
  const demandes = await demandesNonTraitees();

  const source = precedente?.edition;
  const regles = precedente?.regles;

  const poids = {
    jury: Math.round(Number(source?.poidsJury ?? 0.5) * 100),
    public: Math.round(Number(source?.poidsPublic ?? 0.3) * 100),
    ca: Math.round(Number(source?.poidsCa ?? 0.2) * 100),
  };

  const reprises: { nom: string; libelle: string; detail: string }[] = [
    {
      nom: 'repriseCategories',
      libelle: 'Les catégories',
      detail: 'Autodidacte et Diplômée, avec leurs descriptions.',
    },
    {
      nom: 'repriseEtapes',
      libelle: 'Les étapes du format',
      detail: 'Inscription, Journées Splendide, qualification, prospection, finale, cérémonie — sans leurs dates.',
    },
    {
      nom: 'reprisePrix',
      libelle: 'Les prix et leurs montants',
      detail: 'À relire : les montants se renégocient chaque année.',
    },
    {
      nom: 'repriseCriteres',
      libelle: 'La grille du jury',
      detail: 'Les six critères et leurs poids.',
    },
    {
      nom: 'repriseTextes',
      libelle: 'Les textes du bandeau',
      detail: 'Un texte par phase, modifiable ensuite sans déploiement.',
    },
  ];

  return (
    <>
      <AdminNav
        active="competition"
        edition={{
          annee: pilotee?.edition.annee ?? annee,
          regionHonneur: pilotee?.edition.regionHonneur ?? null,
          phase: pilotee?.edition.phaseCourante ?? 'competition_en_cours',
        }}
        utilisateur={session}
        compteurs={{ demandes }}
      />

      <div className="min-w-0 flex-1 p-s-6 md:p-s-10">
        <EnTeteCompetition actif="editions" />
        <TitreAdmin
          titre="Nouvelle édition"
          sousTitre="L’édition est créée en brouillon : rien n’apparaît sur le site public avant que vous ne la mettiez en ligne."
          action={
            <Link href="/admin/competition/editions" className="min-h-cible font-bold text-rose-600 underline">
              Retour aux éditions
            </Link>
          }
        />

        {/* Déjà décodé par Next : le redécoder planterait sur un « % ». */}
        {e && (
          <p role="alert" className="mt-s-5 rounded-champ bg-alerte-50 p-s-4 text-alerte-900">
            {e}
          </p>
        )}

        <form method="post" action="/admin/actions/edition" className="mt-s-8 max-w-[840px] space-y-s-6">
          <fieldset className="rounded-bloc border border-gris-200 bg-white p-s-6">
            <legend className="px-s-2 font-bold">L’édition</legend>
            <div className="grid gap-s-4 sm:grid-cols-2">
              <div>
                <label htmlFor="annee" className="block font-bold">
                  Année
                </label>
                <input
                  id="annee"
                  name="annee"
                  type="number"
                  min={2024}
                  max={2100}
                  step={1}
                  required
                  defaultValue={annee}
                  className={CHAMP}
                />
              </div>
              <div>
                <label htmlFor="libelle" className="block font-bold">
                  Libellé affiché
                </label>
                <input
                  id="libelle"
                  name="libelle"
                  type="text"
                  defaultValue={`Édition ${annee}`}
                  className={CHAMP}
                />
              </div>
              <div>
                <label htmlFor="regionHonneur" className="block font-bold">
                  Région à l’honneur
                </label>
                <input
                  id="regionHonneur"
                  name="regionHonneur"
                  type="text"
                  placeholder="Laisser vide tant que ce n’est pas arrêté"
                  className={CHAMP}
                />
              </div>
              <div>
                <label htmlFor="nbFinalistes" className="block font-bold">
                  Finalistes par catégorie
                </label>
                <input
                  id="nbFinalistes"
                  name="nbFinalistes"
                  type="number"
                  min={1}
                  max={100}
                  defaultValue={source?.nbFinalistesParCategorie ?? 10}
                  className={CHAMP}
                />
              </div>
              <div>
                <label htmlFor="lieuCeremonie" className="block font-bold">
                  Lieu de la cérémonie
                </label>
                <input id="lieuCeremonie" name="lieuCeremonie" type="text" className={CHAMP} />
              </div>
              <div>
                <label htmlFor="dateCeremonie" className="block font-bold">
                  Date de la cérémonie
                </label>
                <input id="dateCeremonie" name="dateCeremonie" type="date" className={CHAMP} />
              </div>
            </div>
            <p className="mt-s-4 text-petit text-gris-600">
              Un champ laissé vide n’affiche rien sur le site : il vaut mieux une place vide qu’une
              date non confirmée.
            </p>
          </fieldset>

          <fieldset className="rounded-bloc border border-gris-200 bg-white p-s-6">
            <legend className="px-s-2 font-bold">Pondération du classement</legend>
            <p className="text-petit text-gris-600">
              La somme doit faire exactement 100 %. La base refuse toute autre valeur.
            </p>
            <div className="mt-s-4 grid gap-s-4 sm:grid-cols-3">
              {[
                { nom: 'poidsJury', libelle: 'Jury', valeur: poids.jury },
                { nom: 'poidsPublic', libelle: 'Public', valeur: poids.public },
                { nom: 'poidsCa', libelle: 'Ventes', valeur: poids.ca },
              ].map((p) => (
                <div key={p.nom}>
                  <label htmlFor={p.nom} className="block font-bold">
                    {p.libelle} (%)
                  </label>
                  <input
                    id={p.nom}
                    name={p.nom}
                    type="number"
                    min={0}
                    max={100}
                    step={1}
                    defaultValue={p.valeur}
                    className={CHAMP}
                  />
                </div>
              ))}
            </div>
          </fieldset>

          <fieldset className="rounded-bloc border border-gris-200 bg-white p-s-6">
            <legend className="px-s-2 font-bold">Finale digitale</legend>
            <p className="text-petit text-gris-600">
              Les deux dates peuvent rester vides : vous les poserez dans les paramètres quand elles
              seront arrêtées. Aucun vote n’est possible hors de cette fenêtre, la base s’en assure.
            </p>
            <div className="mt-s-4 grid gap-s-4 sm:grid-cols-2">
              <div>
                <label htmlFor="ouverture" className="block font-bold">
                  Ouverture des votes
                </label>
                <input id="ouverture" name="ouverture" type="datetime-local" className={CHAMP} />
              </div>
              <div>
                <label htmlFor="fermeture" className="block font-bold">
                  Clôture des votes
                </label>
                <input id="fermeture" name="fermeture" type="datetime-local" className={CHAMP} />
              </div>
              <div>
                <label htmlFor="affichageCompteurs" className="block font-bold">
                  Compteurs de votes
                </label>
                <select
                  id="affichageCompteurs"
                  name="affichageCompteurs"
                  defaultValue={regles?.affichageCompteurs ?? 'masques'}
                  className={CHAMP}
                >
                  <option value="masques">Masqués</option>
                  <option value="visibles">Visibles</option>
                  <option value="masques_derniere_journee">Masqués la dernière journée</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="flex min-h-cible items-center gap-s-3">
                  <input
                    type="checkbox"
                    name="exigeOtp"
                    defaultChecked={regles?.exigeOtp ?? true}
                    className="h-5 w-5"
                  />
                  <span>
                    <span className="font-bold">Vérifier le vote par un code</span>
                    <span className="block text-petit text-gris-600">
                      Décoché, la saisie du numéro suffit à voter : pratique pour les essais,
                      indéfendable pour une finale dotée d’un million de francs. Modifiable ensuite.
                    </span>
                  </span>
                </label>
              </div>
            </div>
          </fieldset>

          <fieldset className="rounded-bloc border border-gris-200 bg-white p-s-6">
            <legend className="px-s-2 font-bold">
              {source ? `Reprendre de l’édition ${source.annee}` : 'Configuration de départ'}
            </legend>
            {source ? (
              <p className="text-petit text-gris-600">
                Ce qui est propre à une année n’est jamais repris : ni les dates des étapes, ni les
                candidates, ni les jurés, ni les votes.
              </p>
            ) : (
              <p className="text-petit text-gris-600">
                Aucune édition précédente : l’édition sera créée avec les deux catégories, les sept
                étapes du format, la grille de six critères et les textes de bandeau par défaut.
              </p>
            )}

            {source && (
              <ul className="mt-s-4 space-y-s-2">
                {reprises.map((r) => (
                  <li key={r.nom}>
                    <label className="flex min-h-cible items-start gap-s-3 py-s-1">
                      <input
                        type="checkbox"
                        name={r.nom}
                        defaultChecked
                        className="mt-s-2 h-5 w-5 shrink-0"
                      />
                      <span>
                        <span className="font-bold">{r.libelle}</span>
                        <span className="block text-petit text-gris-600">{r.detail}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </fieldset>

          <div className="flex flex-wrap items-center gap-s-4">
            <button
              type="submit"
              className="min-h-[48px] rounded-pilule bg-rose-500 px-s-6 font-bold uppercase tracking-wide text-white"
            >
              Créer l’édition
            </button>
            <p className="text-petit text-gris-600">
              Créée en brouillon. Vous la mettrez en ligne depuis l’écran Éditions.
            </p>
          </div>
        </form>
      </div>
    </>
  );
}
