import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { asc, eq, inArray } from 'drizzle-orm';
import { db } from '@/db/client';
import {
  candidates,
  categories,
  consentements,
  participations,
  zones,
} from '@/db/schema';
import { formatFcfa } from '@/lib/format/money';
import { aLeDroit, sessionAdmin } from '@/modules/admin/auth';
import { demandesNonTraitees, editionPilotee } from '@/modules/admin/tableau-de-bord';
import { AdminNav, TitreAdmin } from '@/ui/admin/AdminNav';
import { EnTeteCompetition } from '@/ui/admin/EnTeteCompetition';
import { BadgeEtat } from '@/ui/primitives/Badge';

export const metadata: Metadata = { title: 'Candidates', robots: { index: false } };
export const dynamic = 'force-dynamic';

const STATUTS = [
  'inscrite',
  'retenue',
  'qualifiee',
  'demi_finaliste',
  'finaliste',
  'laureate',
  'retiree',
] as const;

const CONSENTEMENTS = [
  { cle: 'nom_photo', libelle: 'Nom et photo' },
  { cle: 'video', libelle: 'Vidéo' },
  { cle: 'niveau_etudes', libelle: 'Niveau d’études' },
  { cle: 'chiffre_affaires', libelle: 'Chiffre d’affaires' },
  { cle: 'communication_future', libelle: 'Communication future' },
] as const;

export default async function PageCandidates({
  searchParams,
}: {
  searchParams: Promise<{ e?: string; ok?: string; fiche?: string }>;
}) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');
  if (!aLeDroit(session.role, 'gererCandidates')) redirect('/admin?e=droit');

  const { e, ok, fiche } = await searchParams;
  const pilotee = await editionPilotee();
  if (!pilotee) redirect('/admin');
  const edition = pilotee.edition;

  const lignes = await db
    .select({
      participationId: participations.id,
      numero: participations.ordreAffichage,
      statut: participations.statut,
      publieeLe: participations.publieeLe,
      caFcfa: participations.caCompetitionFcfa,
      niveauEtudes: participations.niveauEtudes,
      presentation: participations.presentation,
      videoRef: participations.videoRef,
      prenom: candidates.prenom,
      nom: candidates.nom,
      slug: candidates.slug,
      categorieId: participations.categorieId,
      categorie: categories.nom,
      zoneId: participations.zoneId,
      zone: zones.nom,
    })
    .from(participations)
    .innerJoin(candidates, eq(candidates.id, participations.candidateId))
    .leftJoin(categories, eq(categories.id, participations.categorieId))
    .leftJoin(zones, eq(zones.id, participations.zoneId))
    .where(eq(participations.editionId, edition.id))
    .orderBy(asc(participations.ordreAffichage));

  const ids = lignes.map((l) => l.participationId);
  const accords =
    ids.length > 0
      ? await db.select().from(consentements).where(inArray(consentements.participationId, ids))
      : [];

  const choisie = lignes.find((l) => l.participationId === fiche);
  const sesAccords = new Map(
    accords
      .filter((a) => a.participationId === fiche)
      .map((a) => [a.type as string, a.accorde]),
  );

  const [lesCategories, lesZones, demandes] = await Promise.all([
    db.select().from(categories).where(eq(categories.editionId, edition.id)).orderBy(asc(categories.ordre)),
    db.select().from(zones).where(eq(zones.editionId, edition.id)).orderBy(asc(zones.ordre)),
    demandesNonTraitees(),
  ]);

  const peutSaisirCa = aLeDroit(session.role, 'saisirChiffreAffaires');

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
        <EnTeteCompetition actif="candidates" />
        <TitreAdmin
          titre="Candidates"
          sousTitre={`${lignes.length} participation(s) à l’édition ${edition.annee}`}
        />

        {e && (
          <p role="alert" className="mt-s-5 rounded-champ bg-alerte-50 p-s-4 text-alerte-900">
            {e}
          </p>
        )}
        {ok && (
          <p className="mt-s-5 rounded-champ bg-succes-50 p-s-4 text-succes-900">
            Fiche enregistrée. Le site public est à jour.
          </p>
        )}

        {/* Fiche en cours d'édition */}
        {choisie && (
          <section className="mt-s-8 rounded-bloc border-2 border-rose-500 bg-white p-s-6">
            <h2 className="font-display text-display-s">
              {choisie.prenom} {choisie.nom}
            </h2>
            <p className="mt-s-1 text-petit text-gris-600">
              Finaliste n° {String(choisie.numero).padStart(2, '0')} · /vote/{choisie.slug}
            </p>

            <form method="post" action="/admin/actions/candidate" className="mt-s-6 space-y-s-5">
              <input type="hidden" name="participationId" value={choisie.participationId} />
              <input type="hidden" name="slug" value={choisie.slug} />

              <div className="grid gap-s-4 md:grid-cols-3">
                <div>
                  <label htmlFor="statut" className="block font-bold">Statut</label>
                  <select
                    id="statut"
                    name="statut"
                    defaultValue={choisie.statut}
                    className="mt-s-2 min-h-[48px] w-full rounded-champ border-2 border-gris-200 bg-white px-s-3"
                  >
                    {STATUTS.map((s) => (
                      <option key={s} value={s}>
                        {s.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="categorieId" className="block font-bold">Catégorie</label>
                  <select
                    id="categorieId"
                    name="categorieId"
                    defaultValue={choisie.categorieId ?? ''}
                    className="mt-s-2 min-h-[48px] w-full rounded-champ border-2 border-gris-200 bg-white px-s-3"
                  >
                    {lesCategories.map((c) => (
                      <option key={c.id} value={c.id}>{c.nom}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="zoneId" className="block font-bold">Zone</label>
                  <select
                    id="zoneId"
                    name="zoneId"
                    defaultValue={choisie.zoneId ?? ''}
                    className="mt-s-2 min-h-[48px] w-full rounded-champ border-2 border-gris-200 bg-white px-s-3"
                  >
                    <option value="">—</option>
                    {lesZones.map((z) => (
                      <option key={z.id} value={z.id}>{z.nom}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-s-4 md:grid-cols-3">
                <div>
                  <label htmlFor="videoRef" className="block font-bold">
                    Identifiant de la vidéo YouTube
                  </label>
                  <input
                    id="videoRef"
                    name="videoRef"
                    defaultValue={choisie.videoRef ?? ''}
                    placeholder="dQw4w9WgXcQ"
                    className="mt-s-2 min-h-[48px] w-full rounded-champ border-2 border-gris-200 px-s-3"
                  />
                </div>
                <div>
                  <label htmlFor="niveauEtudes" className="block font-bold">Niveau d’études</label>
                  <input
                    id="niveauEtudes"
                    name="niveauEtudes"
                    defaultValue={choisie.niveauEtudes ?? ''}
                    className="mt-s-2 min-h-[48px] w-full rounded-champ border-2 border-gris-200 px-s-3"
                  />
                </div>
                <div>
                  <label htmlFor="caFcfa" className="block font-bold">
                    Chiffre d’affaires en compétition
                  </label>
                  <input
                    id="caFcfa"
                    name="caFcfa"
                    type="number"
                    min={0}
                    step={500}
                    disabled={!peutSaisirCa}
                    defaultValue={choisie.caFcfa ?? ''}
                    className="mt-s-2 min-h-[48px] w-full rounded-champ border-2 border-gris-200 px-s-3 disabled:bg-gris-50"
                  />
                  {!peutSaisirCa && (
                    <p className="mt-s-1 text-micro text-gris-600">
                      Seul le super-admin saisit le chiffre d’affaires.
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="presentation" className="block font-bold">
                  Présentation écrite par la candidate
                </label>
                <textarea
                  id="presentation"
                  name="presentation"
                  rows={4}
                  defaultValue={choisie.presentation ?? ''}
                  className="mt-s-2 w-full rounded-champ border-2 border-gris-200 p-s-3"
                />
              </div>

              <fieldset className="rounded-champ bg-gris-50 p-s-4">
                <legend className="px-s-2 font-bold">Consentements signés</legend>
                <p className="text-petit text-gris-600">
                  Un consentement décoché fait disparaître l’information du site. Elle n’est jamais
                  remplacée par autre chose.
                </p>
                <div className="mt-s-3 flex flex-wrap gap-s-5">
                  {CONSENTEMENTS.map((c) => (
                    <label key={c.cle} className="flex min-h-cible items-center gap-s-2">
                      <input
                        type="checkbox"
                        name="consentement"
                        value={c.cle}
                        defaultChecked={sesAccords.get(c.cle) === true}
                        className="h-5 w-5"
                      />
                      {c.libelle}
                    </label>
                  ))}
                </div>
              </fieldset>

              <label className="flex min-h-cible items-center gap-s-3">
                <input
                  type="checkbox"
                  name="publiee"
                  defaultChecked={choisie.publieeLe !== null}
                  className="h-5 w-5"
                />
                <span className="font-bold">Fiche publiée sur le site</span>
              </label>

              <button
                type="submit"
                className="min-h-[48px] rounded-pilule bg-rose-500 px-s-6 font-bold uppercase tracking-wide text-white"
              >
                Enregistrer la fiche
              </button>
            </form>
          </section>
        )}

        {/* Liste */}
        <section className="mt-s-8 overflow-x-auto rounded-bloc border border-gris-200 bg-white">
          <table className="w-full min-w-[820px] border-collapse">
            <caption className="sr-only">Participations à l’édition {edition.annee}</caption>
            <thead>
              <tr className="border-b border-gris-200 text-left">
                {['N°', 'Candidate', 'Catégorie', 'Zone', 'Statut', 'CA', 'Publiée', ''].map((t) => (
                  <th key={t} scope="col" className="px-s-4 py-s-3 text-micro uppercase tracking-wide text-gris-600">
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lignes.map((l) => (
                <tr key={l.participationId} className="border-b border-gris-100 last:border-0">
                  <td className="px-s-4 py-s-3 font-display">{String(l.numero).padStart(2, '0')}</td>
                  <td className="px-s-4 py-s-3 font-bold">
                    {l.prenom} {l.nom}
                  </td>
                  <td className="px-s-4 py-s-3 text-petit">{l.categorie ?? '—'}</td>
                  <td className="px-s-4 py-s-3 text-petit text-gris-600">{l.zone ?? '—'}</td>
                  <td className="px-s-4 py-s-3 text-petit">{l.statut.replace(/_/g, ' ')}</td>
                  <td className="px-s-4 py-s-3 text-petit">
                    {l.caFcfa !== null ? formatFcfa(l.caFcfa) : '—'}
                  </td>
                  <td className="px-s-4 py-s-3">
                    {l.publieeLe ? (
                      <BadgeEtat ton="succes">En ligne</BadgeEtat>
                    ) : (
                      <BadgeEtat>Masquée</BadgeEtat>
                    )}
                  </td>
                  <td className="px-s-4 py-s-3">
                    <a
                      href={`/admin/competition/candidates?fiche=${l.participationId}`}
                      className="min-h-cible font-bold text-rose-600 underline"
                    >
                      Modifier
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </>
  );
}
