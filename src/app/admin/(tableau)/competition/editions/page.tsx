import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import clsx from 'clsx';
import { desc, eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { editions, phases, reglesDeVote } from '@/db/schema';
import { dateHeure } from '@/lib/format/date';
import { aLeDroit, sessionAdmin } from '@/modules/admin/auth';
import { demandesNonTraitees, editionPilotee } from '@/modules/admin/tableau-de-bord';
import { AdminNav, TitreAdmin } from '@/ui/admin/AdminNav';
import { EnTeteCompetition } from '@/ui/admin/EnTeteCompetition';
import { InterrupteurVotes } from '@/ui/admin/InterrupteurVotes';
import { BadgeEtat } from '@/ui/primitives/Badge';

export const metadata: Metadata = { title: 'Éditions', robots: { index: false } };
export const dynamic = 'force-dynamic';

const PHASES: Record<string, string> = {
  competition_en_cours: 'Compétition en cours',
  votes_ouverts: 'Votes ouverts',
  votes_clos: 'Votes clos',
  resultats: 'Résultats',
  archivee: 'Archivée',
};

/** Codes d'erreur courts posés par les actions ; tout autre contenu de `e` est
 *  un message déjà rédigé, affiché tel quel. */
const ERREURS: Record<string, string> = {
  droit: 'Votre rôle ne permet pas cette action.',
  phase: 'Phase inconnue.',
  edition: 'Édition introuvable.',
  confirmation: 'Phase inchangée : le mot CLOTURER n’a pas été saisi correctement.',
};

const SUCCES: Record<string, string> = {
  '1': 'Réglages enregistrés. Le site public est à jour.',
  phase: 'Phase mise à jour.',
  creee: 'Édition créée, en brouillon. Elle n’apparaîtra sur le site public qu’une fois mise en ligne.',
  publiee: 'Édition en ligne. Le site public l’affiche maintenant.',
  retiree: 'Édition retirée du site public. Elle reste enregistrée ici.',
};

export default async function PageEditions({
  searchParams,
}: {
  searchParams: Promise<{ e?: string; ok?: string; edition?: string }>;
}) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');

  const { e, ok, edition: choisie } = await searchParams;
  const peutConfigurer = aLeDroit(session.role, 'configurerEdition');
  const demandes = await demandesNonTraitees();

  const toutes = await db
    .select({ edition: editions, regles: reglesDeVote })
    .from(editions)
    .leftJoin(reglesDeVote, eq(reglesDeVote.editionId, editions.id))
    .orderBy(desc(editions.annee));

  const pilotee = await editionPilotee();

  // Aucune édition enregistrée : le seul geste utile est d'en créer une.
  if (toutes.length === 0) {
    return (
      <>
        <AdminNav
          active="competition"
          edition={{ annee: new Date().getUTCFullYear(), regionHonneur: null, phase: 'competition_en_cours' }}
          utilisateur={session}
          compteurs={{ demandes }}
        />
        <div className="min-w-0 flex-1 p-s-6 md:p-s-10">
        <EnTeteCompetition actif="editions" />
          <TitreAdmin titre="Éditions" sousTitre="Aucune édition n’est encore enregistrée." />
          <p className="mesure mt-s-6 text-gris-600">
            Le site public reste en attente tant qu’aucune édition n’est en ligne.
          </p>
          {peutConfigurer && (
            <Link
              href="/admin/competition/editions/nouvelle"
              className="mt-s-6 inline-flex min-h-[48px] items-center rounded-pilule bg-rose-500 px-s-6 font-bold uppercase tracking-wide text-white"
            >
              Créer la première édition
            </Link>
          )}
        </div>
      </>
    );
  }

  // L'édition travaillée : celle choisie dans la liste, sinon celle que pilote
  // le tableau de bord (l'édition en ligne la plus récente).
  const selection =
    toutes.find((l) => l.edition.id === choisie) ??
    toutes.find((l) => l.edition.id === pilotee?.edition.id) ??
    toutes[0];

  const courante = selection.edition;
  const reglesCourantes = selection.regles;
  const lesPhases = await db
    .select()
    .from(phases)
    .where(eq(phases.editionId, courante.id))
    .orderBy(phases.ordre);

  const aucuneEnLigne = !toutes.some((l) => l.edition.estPubliee);

  return (
    <>
      <AdminNav
        active="competition"
        edition={{
          annee: pilotee?.edition.annee ?? courante.annee,
          regionHonneur: pilotee?.edition.regionHonneur ?? null,
          phase: pilotee?.edition.phaseCourante ?? courante.phaseCourante,
        }}
        utilisateur={session}
        compteurs={{ demandes }}
      />

      <div className="min-w-0 flex-1 p-s-6 md:p-s-10">
        <EnTeteCompetition actif="editions" />
        <TitreAdmin
          titre="Éditions"
          sousTitre="Tout ce qui change d’une année à l’autre vit ici."
          action={
            peutConfigurer ? (
              <Link
                href="/admin/competition/editions/nouvelle"
                className="inline-flex min-h-[48px] items-center rounded-pilule bg-rose-500 px-s-6 font-bold uppercase tracking-wide text-white"
              >
                Nouvelle édition
              </Link>
            ) : undefined
          }
        />

        {/* Le message arrive déjà décodé : Next décode les paramètres d'URL.
            Le redécoder fait planter la page dès qu'il contient un « % » — par
            exemple « la somme fait 110 % ». */}
        {e && (
          <p role="alert" className="mt-s-5 rounded-champ bg-alerte-50 p-s-4 text-alerte-900">
            {ERREURS[e] ?? e}
          </p>
        )}
        {ok && SUCCES[ok] && (
          <p className="mt-s-5 rounded-champ bg-succes-50 p-s-4 text-succes-900">{SUCCES[ok]}</p>
        )}

        {aucuneEnLigne && (
          <section
            aria-labelledby="sans-competition"
            className="mt-s-6 rounded-bloc border-2 border-avert-500 bg-avert-50 p-s-5"
          >
            <h2 id="sans-competition" className="font-bold text-avert-900">
              Aucune édition en ligne
            </h2>
            <p className="mt-s-2 text-avert-900">
              Le site public n’affiche aucune compétition : ni inscriptions, ni vote, ni finalistes.
              Mettez une édition en ligne pour qu’il en parle.
            </p>
          </section>
        )}

        {/* Liste */}
        <section className="mt-s-8 overflow-x-auto rounded-bloc border border-gris-200 bg-white">
          <table className="w-full min-w-[760px] border-collapse">
            <caption className="sr-only">
              Toutes les éditions enregistrées. L’année ouvre les réglages de l’édition.
            </caption>
            <thead>
              <tr className="border-b border-gris-200 text-left">
                {['Année', 'Région à l’honneur', 'Phase', 'Sur le site', 'Fenêtre de vote'].map((t) => (
                  <th key={t} scope="col" className="px-s-4 py-s-3 text-micro uppercase tracking-wide text-gris-600">
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {toutes.map(({ edition, regles }) => (
                <tr
                  key={edition.id}
                  className={clsx(
                    'border-b border-gris-100 last:border-0',
                    edition.id === courante.id && 'bg-rose-50',
                  )}
                >
                  <td className="px-s-4 py-s-3">
                    <Link
                      href={`/admin/competition/editions?edition=${edition.id}`}
                      aria-current={edition.id === courante.id ? 'true' : undefined}
                      className="font-display text-titre-m text-rose-600 underline"
                    >
                      {edition.annee}
                    </Link>
                  </td>
                  <td className="px-s-4 py-s-3">{edition.regionHonneur ?? '—'}</td>
                  <td className="px-s-4 py-s-3">{PHASES[edition.phaseCourante]}</td>
                  <td className="px-s-4 py-s-3">
                    {edition.estPubliee ? (
                      <BadgeEtat ton="succes">En ligne</BadgeEtat>
                    ) : (
                      <BadgeEtat>Brouillon</BadgeEtat>
                    )}
                  </td>
                  <td className="px-s-4 py-s-3 text-petit text-gris-600">
                    {regles?.ouverture && regles?.fermeture
                      ? `${dateHeure(regles.ouverture)} → ${dateHeure(regles.fermeture)}`
                      : 'non définie'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Mise en ligne de l'édition choisie */}
        <section className="mt-s-10">
          <h2 className="font-display text-display-s">
            Édition {courante.annee}
            <span className="ml-s-3 align-middle text-petit font-normal text-gris-600">
              {courante.estPubliee ? 'en ligne' : 'brouillon, invisible du public'}
            </span>
          </h2>

          {!peutConfigurer ? (
            <p className="mt-s-4 text-gris-600">Seul le super-admin modifie les paramètres.</p>
          ) : (
            <>
              <div className="mt-s-5 rounded-bloc border-2 border-gris-200 bg-white p-s-6">
                <p className="surtitre text-gris-600">Présence sur le site public</p>
                {courante.estPubliee ? (
                  <form method="post" action="/admin/actions/publication" className="mt-s-4">
                    <input type="hidden" name="editionId" value={courante.id} />
                    <input type="hidden" name="enLigne" value="non" />
                    <p className="mesure">
                      Cette édition est visible du public. La retirer renvoie le site à l’édition en
                      ligne la plus récente, ou à l’attente s’il n’y en a plus aucune.
                    </p>
                    <label htmlFor="confirmation-retrait" className="mt-s-4 block font-bold">
                      Saisissez RETIRER pour confirmer
                    </label>
                    <input
                      id="confirmation-retrait"
                      name="confirmation"
                      autoComplete="off"
                      placeholder="RETIRER"
                      className="mt-s-2 min-h-[48px] w-full max-w-[280px] rounded-champ border-2 border-gris-200 px-s-4 font-bold uppercase tracking-wide"
                    />
                    <button
                      type="submit"
                      className="mt-s-4 block min-h-[48px] rounded-pilule border-2 border-noir px-s-6 font-bold uppercase tracking-wide"
                    >
                      Retirer du site
                    </button>
                  </form>
                ) : (
                  <form method="post" action="/admin/actions/publication" className="mt-s-4">
                    <input type="hidden" name="editionId" value={courante.id} />
                    <input type="hidden" name="enLigne" value="oui" />
                    <p className="mesure">
                      Tant qu’elle est en brouillon, vous pouvez tout changer sans que personne ne
                      le voie. La mise en ligne la fait apparaître sur le site public, dans la phase
                      choisie ci-dessous — commencez par «&nbsp;Hors saison&nbsp;» ou
                      «&nbsp;Inscriptions&nbsp;». Les autres écrans — candidates, jury, votes,
                      résultats — suivront alors cette édition.
                    </p>
                    <button
                      type="submit"
                      className="mt-s-4 min-h-[48px] rounded-pilule bg-rose-500 px-s-6 font-bold uppercase tracking-wide text-white"
                    >
                      Mettre en ligne
                    </button>
                  </form>
                )}
              </div>

              {/* Phase de l'édition choisie */}
              <div className="mt-s-6">
                {!courante.estPubliee && (
                  <p className="mb-s-3 text-petit text-gris-600">
                    La phase se règle dès maintenant : elle ne sera visible qu’à la mise en ligne.
                  </p>
                )}
                <InterrupteurVotes
                  editionId={courante.id}
                  phase={courante.phaseCourante}
                  autorise={aLeDroit(session.role, 'changerPhase')}
                  retour="/admin/competition/editions"
                />
              </div>
            </>
          )}
        </section>

        {/* Paramètres de l'édition choisie */}
        {peutConfigurer && (
          <section className="mt-s-10">
            <h2 className="font-display text-display-s">Paramètres de l’édition {courante.annee}</h2>

            <form method="post" action="/admin/actions/parametres" className="mt-s-5 space-y-s-6">
              <input type="hidden" name="editionId" value={courante.id} />

              <fieldset className="rounded-bloc border border-gris-200 bg-white p-s-6">
                <legend className="px-s-2 font-bold">Pondération du classement</legend>
                <p className="text-petit text-gris-600">
                  La somme doit faire exactement 100 %. La base refuse toute autre valeur.
                </p>
                <div className="mt-s-4 grid gap-s-4 sm:grid-cols-3">
                  {[
                    { nom: 'poidsJury', libelle: 'Jury', valeur: Number(courante.poidsJury) },
                    { nom: 'poidsPublic', libelle: 'Public', valeur: Number(courante.poidsPublic) },
                    { nom: 'poidsCa', libelle: 'Ventes', valeur: Number(courante.poidsCa) },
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
                        defaultValue={Math.round(p.valeur * 100)}
                        className="mt-s-2 min-h-[48px] w-full rounded-champ border-2 border-gris-200 px-s-3"
                      />
                    </div>
                  ))}
                </div>
              </fieldset>

              <fieldset className="rounded-bloc border border-gris-200 bg-white p-s-6">
                <legend className="px-s-2 font-bold">Règles de vote</legend>
                <div className="grid gap-s-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="ouverture" className="block font-bold">
                      Ouverture des votes
                    </label>
                    <input
                      id="ouverture"
                      name="ouverture"
                      type="datetime-local"
                      defaultValue={reglesCourantes?.ouverture?.toISOString().slice(0, 16) ?? ''}
                      className="mt-s-2 min-h-[48px] w-full rounded-champ border-2 border-gris-200 px-s-3"
                    />
                  </div>
                  <div>
                    <label htmlFor="fermeture" className="block font-bold">
                      Clôture des votes
                    </label>
                    <input
                      id="fermeture"
                      name="fermeture"
                      type="datetime-local"
                      defaultValue={reglesCourantes?.fermeture?.toISOString().slice(0, 16) ?? ''}
                      className="mt-s-2 min-h-[48px] w-full rounded-champ border-2 border-gris-200 px-s-3"
                    />
                  </div>
                  <div>
                    <label htmlFor="affichageCompteurs" className="block font-bold">
                      Compteurs de votes
                    </label>
                    <select
                      id="affichageCompteurs"
                      name="affichageCompteurs"
                      defaultValue={reglesCourantes?.affichageCompteurs ?? 'masques'}
                      className="mt-s-2 min-h-[48px] w-full rounded-champ border-2 border-gris-200 bg-white px-s-3"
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
                        defaultChecked={reglesCourantes?.exigeOtp ?? true}
                        className="h-5 w-5"
                      />
                      <span>
                        <span className="font-bold">Vérifier le vote par un code</span>
                        <span className="block text-petit text-gris-600">
                          Décoché, la saisie du numéro suffit à voter : pratique pour les essais,
                          indéfendable pour une finale dotée d’un million de francs.
                        </span>
                      </span>
                    </label>
                  </div>
                  <div>
                    <label htmlFor="plafondOtp" className="block font-bold">
                      Demandes de code par heure et par connexion
                    </label>
                    <input
                      id="plafondOtp"
                      name="plafondOtp"
                      type="number"
                      min={1}
                      max={50}
                      defaultValue={reglesCourantes?.plafondOtpParIpHeure ?? 5}
                      className="mt-s-2 min-h-[48px] w-full rounded-champ border-2 border-gris-200 px-s-3"
                    />
                  </div>
                </div>
                <p className="mt-s-4 text-petit text-gris-600">
                  Ces valeurs sont reprises telles quelles dans le règlement des votes publié.
                </p>
              </fieldset>

              <fieldset className="rounded-bloc border border-gris-200 bg-white p-s-6">
                <legend className="px-s-2 font-bold">Étapes affichées</legend>
                <p className="text-petit text-gris-600">
                  Une étape décochée disparaît du site, par exemple la demi-finale tant qu’elle
                  n’est pas confirmée.
                </p>
                {lesPhases.length === 0 ? (
                  <p className="mt-s-4 text-gris-600">
                    Aucune étape enregistrée pour cette édition : le site n’affiche pas de
                    programme.
                  </p>
                ) : (
                  <ul className="mt-s-4 space-y-s-2">
                    {lesPhases.map((p) => (
                      <li key={p.id}>
                        <label className="flex min-h-cible items-center gap-s-3">
                          <input
                            type="checkbox"
                            name="phaseActive"
                            value={p.id}
                            defaultChecked={p.estActive}
                            className="h-5 w-5"
                          />
                          <span>
                            <span className="font-bold">{p.nom}</span>
                            {p.dureeAffichee && (
                              <span className="text-gris-600"> · {p.dureeAffichee}</span>
                            )}
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                )}
              </fieldset>

              <button
                type="submit"
                className="min-h-[48px] rounded-pilule bg-rose-500 px-s-6 font-bold uppercase tracking-wide text-white"
              >
                Enregistrer les réglages
              </button>
            </form>
          </section>
        )}
      </div>
    </>
  );
}
