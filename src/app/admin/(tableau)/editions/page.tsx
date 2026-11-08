import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { desc, eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { editions, phases, reglesDeVote } from '@/db/schema';
import { dateHeure } from '@/lib/format/date';
import { aLeDroit, sessionAdmin } from '@/modules/admin/auth';
import { demandesNonTraitees, editionPilotee } from '@/modules/admin/tableau-de-bord';
import { AdminNav, TitreAdmin } from '@/ui/admin/AdminNav';
import { BadgeEtat } from '@/ui/primitives/Badge';

export const metadata: Metadata = { title: 'Éditions', robots: { index: false } };
export const dynamic = 'force-dynamic';

const PHASES: Record<string, string> = {
  hors_saison: 'Hors saison',
  inscriptions_ouvertes: 'Inscriptions ouvertes',
  competition_en_cours: 'Compétition en cours',
  votes_ouverts: 'Votes ouverts',
  votes_clos: 'Votes clos',
  resultats: 'Résultats',
};

export default async function PageEditions({
  searchParams,
}: {
  searchParams: Promise<{ e?: string; ok?: string }>;
}) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');

  const { e, ok } = await searchParams;
  const pilotee = await editionPilotee();
  if (!pilotee) redirect('/admin');

  const toutes = await db
    .select({ edition: editions, regles: reglesDeVote })
    .from(editions)
    .leftJoin(reglesDeVote, eq(reglesDeVote.editionId, editions.id))
    .orderBy(desc(editions.annee));

  const courante = pilotee.edition;
  const reglesCourantes = pilotee.regles;
  const lesPhases = await db
    .select()
    .from(phases)
    .where(eq(phases.editionId, courante.id))
    .orderBy(phases.ordre);

  const peutConfigurer = aLeDroit(session.role, 'configurerEdition');
  const demandes = await demandesNonTraitees();

  return (
    <>
      <AdminNav
        active="editions"
        edition={{
          annee: courante.annee,
          regionHonneur: courante.regionHonneur,
          phase: courante.phaseCourante,
        }}
        utilisateur={session}
        compteurs={{ demandes }}
        aVenir={['partenaires', 'contenus', 'demandes', 'journal']}
      />

      <div className="min-w-0 flex-1 p-s-6 md:p-s-10">
        <TitreAdmin titre="Éditions" sousTitre="Tout ce qui change d’une année à l’autre vit ici." />

        {e && (
          <p role="alert" className="mt-s-5 rounded-champ bg-alerte-50 p-s-4 text-alerte-900">
            {decodeURIComponent(e)}
          </p>
        )}
        {ok && (
          <p className="mt-s-5 rounded-champ bg-succes-50 p-s-4 text-succes-900">
            Réglages enregistrés. Le site public est à jour.
          </p>
        )}

        {/* Liste */}
        <section className="mt-s-8 overflow-x-auto rounded-bloc border border-gris-200 bg-white">
          <table className="w-full min-w-[720px] border-collapse">
            <caption className="sr-only">Toutes les éditions enregistrées</caption>
            <thead>
              <tr className="border-b border-gris-200 text-left">
                {['Année', 'Région à l’honneur', 'Phase', 'Publiée', 'Fenêtre de vote'].map((t) => (
                  <th key={t} scope="col" className="px-s-4 py-s-3 text-micro uppercase tracking-wide text-gris-600">
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {toutes.map(({ edition, regles }) => (
                <tr key={edition.id} className="border-b border-gris-100 last:border-0">
                  <td className="px-s-4 py-s-3 font-display text-titre-m">{edition.annee}</td>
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

        {/* Paramètres de l'édition pilotée */}
        <section className="mt-s-10">
          <h2 className="font-display text-display-s">Paramètres de l’édition {courante.annee}</h2>

          {!peutConfigurer ? (
            <p className="mt-s-4 text-gris-600">Seul le super-admin modifie les paramètres.</p>
          ) : (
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
              </fieldset>

              <button
                type="submit"
                className="min-h-[48px] rounded-pilule bg-rose-500 px-s-6 font-bold uppercase tracking-wide text-white"
              >
                Enregistrer les réglages
              </button>
            </form>
          )}
        </section>
      </div>
    </>
  );
}
