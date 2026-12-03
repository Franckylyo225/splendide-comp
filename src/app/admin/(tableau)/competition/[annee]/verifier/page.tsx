import { notFound } from 'next/navigation';
import { competitionParAnnee, finalistesDe } from '@/modules/admin/competitions';
import { listerPrix, MODES } from '@/modules/admin/prix';
import { EtapesAssistant } from '@/ui/admin/EtapesAssistant';
import { LienBouton } from '@/ui/primitives/Button';
import { BadgeEtat } from '@/ui/primitives/Badge';

export const dynamic = 'force-dynamic';

/** Étape 3 de l'assistant : vérifier, puis terminer.
 *
 *  L'aperçu est **reconstruit** et non chargé depuis le site public : la
 *  compétition est encore un brouillon, donc ses pages publiques n'existent
 *  pas. Montrer ici ce que verront les visiteurs est le seul moyen honnête de
 *  vérifier avant la mise en ligne.
 *
 *  Il n'y a rien à « enregistrer » : tout l'est déjà, depuis l'étape 1.
 *  Terminer mène à la compétition ; la mise en ligne reste un geste à part,
 *  parce que rendre des pages publiques se décide. */
export default async function Verifier({ params }: { params: Promise<{ annee: string }> }) {
  const { annee } = await params;
  const competition = await competitionParAnnee(Number(annee));
  if (!competition) notFound();

  const [finalistes, prix] = await Promise.all([
    finalistesDe(competition.id),
    listerPrix(competition.id),
  ]);

  const publiees = finalistes.filter((f) => f.publiee);
  const sansPhoto = publiees.filter((f) => !f.photoUrl).length;
  const sansVideo = publiees.filter((f) => !f.videoRef).length;
  const sansCategorie = publiees.filter((f) => !f.categorieId).length;

  const dateHeure = (d: Date | null) =>
    d
      ? d.toLocaleString('fr-FR', {
          dateStyle: 'long',
          timeStyle: 'short',
          timeZone: 'Africa/Abidjan',
        })
      : 'non renseignée';

  return (
    <>
      <EtapesAssistant active={3} />

      <div className="mt-s-8">
        <h2 className="font-display text-titre-l">Vérifier</h2>
        <p className="mt-s-2 text-petit text-gris-600">
          Voilà ce que verront les visiteurs. Rien n’est encore public : la compétition est un
          brouillon jusqu’à sa mise en ligne.
        </p>
      </div>

      <section className="mt-s-8 rounded-champ border border-gris-200 bg-white p-s-5 shadow-carte">
        <h3 className="font-bold">La compétition</h3>
        <dl className="mt-s-4 grid gap-s-4 md:grid-cols-2">
          <div>
            <dt className="surtitre text-gris-500">Nom</dt>
            <dd className="mt-s-1 font-bold">{competition.libelle}</dd>
          </div>
          <div>
            <dt className="surtitre text-gris-500">Finalistes publiées</dt>
            <dd className="mt-s-1 font-bold">{publiees.length}</dd>
          </div>
          <div>
            <dt className="surtitre text-gris-500">Ouverture des votes</dt>
            <dd className="mt-s-1 font-bold">{dateHeure(competition.ouverture)}</dd>
          </div>
          <div>
            <dt className="surtitre text-gris-500">Fermeture des votes</dt>
            <dd className="mt-s-1 font-bold">{dateHeure(competition.fermeture)}</dd>
          </div>
          <div>
            <dt className="surtitre text-gris-500">Poids du classement</dt>
            <dd className="mt-s-1 font-bold">
              {Math.round(competition.partPublic * 100)} % public ·{' '}
              {Math.round(competition.partJury * 100)} % jury
            </dd>
          </div>
          <div>
            <dt className="surtitre text-gris-500">Prix</dt>
            <dd className="mt-s-1 font-bold">{prix.length}</dd>
          </div>
        </dl>

        {competition.description && (
          <div className="mt-s-5">
            <h4 className="surtitre text-gris-500">Description</h4>
            <p className="mt-s-2 whitespace-pre-line text-gris-700">{competition.description}</p>
          </div>
        )}
      </section>

      {/* Ce qui manque, dit franchement. Rien n'est bloquant à ce stade : une
          compétition se complète, et la mise en ligne est un autre geste. */}
      {(publiees.length === 0 || sansPhoto > 0 || sansVideo > 0 || sansCategorie > 0) && (
        <section
          aria-label="À compléter"
          className="mt-s-6 rounded-champ border-2 border-avert bg-avert-50 p-s-5"
        >
          <h3 className="font-bold text-avert-900">À compléter</h3>
          <ul className="mt-s-3 list-disc space-y-s-1 pl-s-5 text-petit text-avert-900">
            {publiees.length === 0 && <li>Aucune finaliste publiée : le public ne verra rien.</li>}
            {sansCategorie > 0 && (
              <li>
                {sansCategorie} finaliste(s) sans catégorie : elles n’apparaîtront dans aucun
                classement.
              </li>
            )}
            {sansPhoto > 0 && (
              <li>
                {sansPhoto} finaliste(s) sans photo : leur fiche affichera un fond hachuré.
              </li>
            )}
            {sansVideo > 0 && (
              <li>{sansVideo} finaliste(s) sans vidéo de vente.</li>
            )}
          </ul>
        </section>
      )}

      {/* L'aperçu : les mêmes informations que la liste publique des
          finalistes, dans le même ordre. */}
      <section className="mt-s-10">
        <h3 className="font-bold">Aperçu des finalistes</h3>
        {publiees.length === 0 ? (
          <p className="mt-s-4 rounded-champ border-2 border-dashed border-gris-300 p-s-8 text-center text-gris-600">
            Aucune finaliste publiée.
          </p>
        ) : (
          <ul className="mt-s-5 grid gap-s-4 sm:grid-cols-2 xl:grid-cols-4">
            {publiees.map((f) => (
              <li
                key={f.participationId}
                className="overflow-hidden rounded-champ border border-gris-200 bg-white"
              >
                <div className="flex aspect-[4/5] items-center justify-center bg-gris-100">
                  {f.photoUrl ? (
                    // L'aperçu n'optimise pas : c'est un écran privé, et
                    // `next/image` refuserait une URL de stockage locale.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={f.photoUrl}
                      alt={`${f.prenom} ${f.nom}`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="font-display text-display-s text-gris-400">
                      {String(f.numero).padStart(2, '0')}
                    </span>
                  )}
                </div>
                <div className="p-s-3">
                  <p className="surtitre text-gris-500">n° {f.numero}</p>
                  <p className="mt-s-1 font-bold">
                    {f.prenom} {f.nom}
                  </p>
                  <p className="mt-s-1 text-petit text-gris-600">
                    {f.categorie ?? 'Sans catégorie'}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-s-10">
        <h3 className="font-bold">Prix</h3>
        {prix.length === 0 ? (
          <p className="mt-s-4 text-gris-600">
            Aucun prix. Vous pourrez en ajouter depuis l’onglet Résultats.
          </p>
        ) : (
          <ul className="mt-s-4 space-y-s-2">
            {prix.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-s-3">
                <span className="font-bold">{p.nom}</span>
                <span className="text-rose-600">
                  {p.montantFcfa === null
                    ? 'montant à confirmer'
                    : `${p.montantFcfa.toLocaleString('fr-FR')} FCFA`}
                </span>
                <BadgeEtat>
                  {MODES.find((m) => m.cle === p.modeAttribution)?.libelle ?? p.modeAttribution}
                </BadgeEtat>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-s-12 flex flex-wrap gap-s-3 border-t border-gris-200 pt-s-6">
        <LienBouton href={`/admin/competition/${competition.annee}/finalistes`}>
          Terminer
        </LienBouton>
        <LienBouton
          href={`/admin/competition/${competition.annee}/finalistes?assistant=1`}
          variante="secondaire"
        >
          Revenir aux finalistes
        </LienBouton>
      </div>
    </>
  );
}
