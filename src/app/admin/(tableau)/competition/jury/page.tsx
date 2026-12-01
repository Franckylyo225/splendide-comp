import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { db } from '@/db/client';
import { categories, criteresJury, jures, notes, participations } from '@/db/schema';
import { dateHeure } from '@/lib/format/date';
import { aLeDroit, sessionAdmin } from '@/modules/admin/auth';
import { demandesNonTraitees, editionPilotee } from '@/modules/admin/tableau-de-bord';
import { AdminNav, TitreAdmin } from '@/ui/admin/AdminNav';
import { EnTeteCompetition } from '@/ui/admin/EnTeteCompetition';
import { BadgeEtat } from '@/ui/primitives/Badge';

export const metadata: Metadata = { title: 'Jury', robots: { index: false } };
export const dynamic = 'force-dynamic';

const MESSAGES: Record<string, string> = {
  relance: 'Lien de connexion renvoyé.',
  affectation: 'Affectations mises à jour.',
  cloture: 'Notation close : les notes validées sont verrouillées.',
};

export default async function PageJuryAdmin({
  searchParams,
}: {
  searchParams: Promise<{ e?: string; ok?: string }>;
}) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');

  const { e, ok } = await searchParams;
  const pilotee = await editionPilotee();
  if (!pilotee) redirect('/admin');
  const edition = pilotee.edition;

  const [lesJures, lesCategories, lesCriteres, finalistes, demandes] = await Promise.all([
    db.select().from(jures).where(eq(jures.editionId, edition.id)).orderBy(asc(jures.nom)),
    db.select().from(categories).where(eq(categories.editionId, edition.id)).orderBy(asc(categories.ordre)),
    db.select().from(criteresJury).where(eq(criteresJury.editionId, edition.id)).orderBy(asc(criteresJury.ordre)),
    db
      .select({ id: participations.id })
      .from(participations)
      .where(and(eq(participations.editionId, edition.id), eq(participations.statut, 'finaliste'))),
    demandesNonTraitees(),
  ]);

  const idsJures = lesJures.map((j) => j.id);
  const toutesLesNotes =
    idsJures.length > 0
      ? await db
          .select({ jureId: notes.jureId, participationId: notes.participationId, etat: notes.etat })
          .from(notes)
          .where(inArray(notes.jureId, idsJures))
      : [];

  const avancement = (jureId: string) => {
    const siennes = toutesLesNotes.filter((n) => n.jureId === jureId);
    const parFiche = new Map<string, string[]>();
    for (const n of siennes) {
      parFiche.set(n.participationId, [...(parFiche.get(n.participationId) ?? []), n.etat]);
    }
    const validees = [...parFiche.values()].filter(
      (etats) => etats.length >= lesCriteres.length && etats.every((x) => x !== 'brouillon'),
    ).length;
    const brouillons = [...parFiche.values()].filter((etats) =>
      etats.some((x) => x === 'brouillon'),
    ).length;
    return { validees, brouillons };
  };

  const peutGerer = aLeDroit(session.role, 'gererJury');
  const notationClose = lesJures.length > 0 && lesJures.every((j) => j.notationClotureeLe);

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
        <EnTeteCompetition actif="jury" />
        <TitreAdmin
          titre="Jury"
          sousTitre={`${lesJures.length} juré(s) · ${lesCriteres.length} critères · ${finalistes.length} finalistes à noter`}
        />

        {e && (
          <p role="alert" className="mt-s-5 rounded-champ bg-alerte-50 p-s-4 text-alerte-900">
            {e === 'confirmation'
              ? 'Notation inchangée : le mot CLOTURER n’a pas été saisi correctement.'
              : e === 'droit'
                ? 'Seul le super-admin gère le jury.'
                : e}
          </p>
        )}
        {ok && MESSAGES[ok] && (
          <p className="mt-s-5 rounded-champ bg-succes-50 p-s-4 text-succes-900">{MESSAGES[ok]}</p>
        )}

        <ul className="mt-s-8 grid gap-s-4 lg:grid-cols-2">
          {lesJures.map((j) => {
            const a = avancement(j.id);
            const affectees = j.categoriesAffectees ?? [];
            return (
              <li key={j.id} className="rounded-bloc border border-gris-200 bg-white p-s-5">
                <div className="flex flex-wrap items-start justify-between gap-s-3">
                  <div>
                    <p className="font-bold">{j.nom}</p>
                    <p className="text-petit text-gris-600">{j.email}</p>
                  </div>
                  {j.notationClotureeLe ? (
                    <BadgeEtat ton="neutre">Notation close</BadgeEtat>
                  ) : a.validees >= finalistes.length ? (
                    <BadgeEtat ton="succes">A tout validé</BadgeEtat>
                  ) : (
                    <BadgeEtat ton="avert">
                      {a.validees} / {finalistes.length}
                    </BadgeEtat>
                  )}
                </div>

                <p className="mt-s-3 text-petit text-gris-600">
                  {a.validees} fiche(s) validée(s), {a.brouillons} brouillon(s)
                  {j.derniereConnexionLe
                    ? ` · dernière connexion le ${dateHeure(j.derniereConnexionLe)}`
                    : ' · jamais connecté'}
                </p>

                {peutGerer && (
                  <div className="mt-s-4 flex flex-wrap gap-s-3">
                    <Link
                      href={`/admin/competition/jury/noter/${j.id}`}
                      className="inline-flex min-h-cible items-center rounded-pilule bg-rose-500 px-s-5 font-bold text-white hover:bg-rose-600"
                    >
                      Saisir les notes
                    </Link>
                    <form method="post" action="/admin/actions/jury">
                      <input type="hidden" name="action" value="relancer" />
                      <input type="hidden" name="email" value={j.email} />
                      <button
                        type="submit"
                        className="min-h-cible rounded-pilule border-2 border-gris-200 px-s-5 font-bold hover:border-noir"
                      >
                        Renvoyer le lien
                      </button>
                    </form>

                    <form method="post" action="/admin/actions/jury" className="flex flex-wrap items-center gap-s-3">
                      <input type="hidden" name="action" value="affecter" />
                      <input type="hidden" name="jureId" value={j.id} />
                      <fieldset className="flex flex-wrap gap-s-3">
                        <legend className="sr-only">Catégories affectées à {j.nom}</legend>
                        {lesCategories.map((c) => (
                          <label key={c.id} className="flex min-h-cible items-center gap-s-2">
                            <input
                              type="checkbox"
                              name="categorie"
                              value={c.id}
                              defaultChecked={affectees.includes(c.id)}
                              className="h-5 w-5"
                            />
                            {c.nom}
                          </label>
                        ))}
                      </fieldset>
                      <button
                        type="submit"
                        className="min-h-cible rounded-pilule border-2 border-gris-200 px-s-5 font-bold hover:border-noir"
                      >
                        Enregistrer
                      </button>
                    </form>
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        {peutGerer && !notationClose && (
          <section className="mt-s-10 rounded-bloc border-2 border-alerte bg-alerte-50 p-s-6">
            <h2 className="font-display text-display-s text-alerte-900">Clore la notation</h2>
            <p className="mesure mt-s-3 text-alerte-900">
              Les notes validées deviennent verrouillées : plus personne ne peut les modifier, pas
              même vous. Les brouillons restent des brouillons et ne comptent pas dans le calcul.
              C’est une condition pour publier les résultats.
            </p>
            <form method="post" action="/admin/actions/jury" className="mt-s-5">
              <input type="hidden" name="action" value="cloturer" />
              <input type="hidden" name="editionId" value={edition.id} />
              <label htmlFor="confirmation" className="block font-bold text-alerte-900">
                Saisissez CLOTURER pour confirmer
              </label>
              <input
                id="confirmation"
                name="confirmation"
                autoComplete="off"
                placeholder="CLOTURER"
                className="mt-s-2 min-h-[48px] w-full max-w-[280px] rounded-champ border-2 border-alerte bg-white px-s-4 font-bold uppercase tracking-wide"
              />
              <button
                type="submit"
                className="ml-s-3 min-h-[48px] rounded-pilule bg-alerte px-s-6 font-bold uppercase tracking-wide text-white"
              >
                Clore la notation
              </button>
            </form>
          </section>
        )}
      </div>
    </>
  );
}
