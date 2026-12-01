import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AlertTriangle, Check, X } from 'lucide-react';
import { dateHeure } from '@/lib/format/date';
import { aLeDroit, sessionAdmin } from '@/modules/admin/auth';
import {
  anomaliesOuvertes,
  avancementJury,
  editionPilotee,
  gardeFousDesactives,
  indicateurs,
  resumeCandidates,
  topParCategorie,
  votesParHeure,
} from '@/modules/admin/tableau-de-bord';
import { prerequis } from '@/modules/results/calcul';
import { AdminNav, TitreAdmin } from '@/ui/admin/AdminNav';
import { InterrupteurVotes } from '@/ui/admin/InterrupteurVotes';
import { SectionPliable } from '@/ui/admin/SectionPliable';
import { BadgeEtat } from '@/ui/primitives/Badge';

export const metadata: Metadata = { title: 'Compétition', robots: { index: false } };
export const dynamic = 'force-dynamic';

const MESSAGES: Record<string, string> = {
  confirmation: "Phase inchangée : le mot CLOTURER n'a pas été saisi correctement.",
  droit: 'Votre rôle ne permet pas cette action.',
  phase: 'Phase inconnue.',
  edition: 'Édition introuvable.',
};

export default async function PageCockpit({
  searchParams,
}: {
  searchParams: Promise<{ e?: string; ok?: string }>;
}) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');

  const { e, ok } = await searchParams;
  const pilotee = await editionPilotee();

  if (!pilotee) {
    return (
      <>
        <AdminNav
          active="competition"
          edition={{ annee: new Date().getUTCFullYear(), regionHonneur: null, phase: 'competition_en_cours' }}
          utilisateur={session}
          compteurs={{}}
        />
        <div className="min-w-0 flex-1 p-s-6 md:p-s-10">
          <TitreAdmin titre="Compétition" sousTitre="Aucune édition enregistrée." />
          <p className="mesure mt-s-6 text-gris-600">
            Le site public reste en attente tant qu’aucune édition n’est en ligne.
            Créez votre première compétition pour commencer.
          </p>
          {aLeDroit(session.role, 'configurerEdition') && (
            <Link
              href="/admin/competition/editions/nouvelle"
              className="mt-s-6 inline-flex min-h-[48px] items-center rounded-pilule bg-rose-500 px-s-6 font-bold uppercase tracking-wide text-white"
            >
              Créer la première compétition
            </Link>
          )}
        </div>
      </>
    );
  }

  const edition = pilotee.edition;
  const [
    chiffres,
    heures,
    tops,
    anomalies,
    jury,
    cands,
    manques,
    controles,
  ] = await Promise.all([
    indicateurs(edition.id),
    votesParHeure(edition.id),
    topParCategorie(edition.id),
    anomaliesOuvertes(edition.id),
    avancementJury(edition.id),
    resumeCandidates(edition.id),
    gardeFousDesactives(edition.id),
    prerequis(edition.id),
  ]);

  const maxHeure = Math.max(1, ...heures.map((h) => h.n));
  const tousSatisfaits = controles.every((c) => c.satisfait);
  const satisfaits = controles.filter((c) => c.satisfait).length;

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
        compteurs={{ votes: anomalies.length }}
      />

      <div className="min-w-0 flex-1 p-s-6 md:p-s-10">
        <TitreAdmin
          titre={`Édition ${edition.annee}`}
          sousTitre={
            edition.estPubliee
              ? 'En ligne sur le site public'
              : 'Brouillon — invisible du public'
          }
          action={
            aLeDroit(session.role, 'configurerEdition') ? (
              <Link
                href="/admin/competition/editions/nouvelle"
                className="inline-flex min-h-[48px] items-center rounded-pilule border-2 border-gris-200 px-s-6 font-bold hover:border-noir"
              >
                Nouvelle édition
              </Link>
            ) : undefined
          }
        />

        {/* Garde-fous */}
        {manques.length > 0 && (
          <section
            aria-labelledby="garde-fous"
            className="mt-s-6 rounded-bloc border-2 border-avert-500 bg-avert-50 p-s-5"
          >
            <h2 id="garde-fous" className="font-bold text-avert-900">
              Garde-fous désactivés
            </h2>
            <ul className="mt-s-3 list-disc space-y-s-1 pl-s-6 text-avert-900">
              {manques.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </section>
        )}

        {e && MESSAGES[e] && (
          <p role="alert" className="mt-s-5 rounded-champ bg-alerte-50 p-s-4 text-alerte-900">
            {MESSAGES[e]}
          </p>
        )}
        {ok === 'phase' && (
          <p className="mt-s-5 rounded-champ bg-succes-50 p-s-4 text-succes-900">
            Phase mise à jour. Le site public l’affiche déjà.
          </p>
        )}

        {/* Contrôle des votes */}
        <div className="mt-s-6">
          <InterrupteurVotes
            editionId={edition.id}
            phase={edition.phaseCourante}
            autorise={aLeDroit(session.role, 'changerPhase')}
          />
        </div>

        {/* Indicateurs */}
        <ul className="mt-s-6 grid gap-s-4 sm:grid-cols-3">
          {chiffres.map((c) => (
            <li key={c.cle} className="rounded-bloc border border-gris-200 bg-white p-s-5">
              <p className="surtitre text-gris-600">{c.libelle}</p>
              <p className="mt-s-2 font-display text-display-s">{c.valeur}</p>
              <p className="mt-s-1 text-petit text-gris-600">{c.detail}</p>
            </li>
          ))}
        </ul>

        {/* Votes par heure */}
        <section className="mt-s-6 rounded-bloc border border-gris-200 bg-white p-s-6">
          <h2 className="font-bold">Votes par heure · aujourd’hui</h2>
          <div className="mt-s-4 flex h-[120px] items-end gap-[2px]" aria-hidden="true">
            {heures.map((h) => (
              <div
                key={h.heure}
                className="flex-1 rounded-t-[2px] bg-rose-500"
                style={{ height: `${Math.max(2, (h.n / maxHeure) * 100)}%` }}
                title={`${h.heure} h : ${h.n} votes`}
              />
            ))}
          </div>
          <div className="mt-s-2 flex justify-between text-micro text-gris-600">
            {['0 h', '6 h', '12 h', '18 h', '23 h'].map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
          <p className="sr-only">
            {heures.filter((h) => h.n > 0).map((h) => `${h.heure} heures : ${h.n} votes`).join(', ') ||
              "Aucun vote enregistré aujourd'hui."}
          </p>
        </section>

        {/* Top 5 par catégorie */}
        {tops.length > 0 && (
          <div className="mt-s-6 grid gap-s-4 lg:grid-cols-2">
            {tops.map(({ categorie, top }) => (
              <section key={categorie} className="rounded-bloc border border-gris-200 bg-white p-s-5">
                <h2 className="font-bold">
                  Top 5 · <span className="text-rose-600">{categorie}</span>
                </h2>
                <ol className="mt-s-3 space-y-s-2">
                  {top.map((f, i) => (
                    <li
                      key={`${categorie}-${f.numero}`}
                      className="flex items-baseline justify-between gap-s-3 border-b border-gris-100 pb-s-2 last:border-0"
                    >
                      <span>
                        <span className="text-gris-600">{i + 1}. </span>
                        <span className="font-bold">
                          {f.prenom} {f.nom}
                        </span>
                      </span>
                      <span className="font-display text-titre-m">
                        {Number(f.votes).toLocaleString('fr-FR')}
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
        )}

        {/* ─── Sections de gestion ─── */}
        <h2 className="mt-s-10 font-display text-display-s">Gestion</h2>
        <div className="mt-s-4 space-y-s-4">

          {/* Configuration */}
          <SectionPliable
            titre="Configuration"
            resume={edition.estPubliee ? 'En ligne' : 'Brouillon'}
            badge={
              edition.estPubliee
                ? <BadgeEtat ton="succes">En ligne</BadgeEtat>
                : <BadgeEtat ton="avert">Brouillon</BadgeEtat>
            }
          >
            <dl className="grid gap-s-4 sm:grid-cols-2">
              <div>
                <dt className="surtitre text-gris-600">Pondération</dt>
                <dd className="mt-s-1 font-bold">
                  Jury {Math.round(Number(edition.poidsJury) * 100)} % ·{' '}
                  Public {Math.round(Number(edition.poidsPublic) * 100)} % ·{' '}
                  Ventes {Math.round(Number(edition.poidsCa) * 100)} %
                </dd>
              </div>
              <div>
                <dt className="surtitre text-gris-600">Fenêtre de vote</dt>
                <dd className="mt-s-1 font-bold">
                  {pilotee.regles?.ouverture && pilotee.regles?.fermeture
                    ? `${dateHeure(pilotee.regles.ouverture)} → ${dateHeure(pilotee.regles.fermeture)}`
                    : 'Non définie'}
                </dd>
              </div>
              <div>
                <dt className="surtitre text-gris-600">Région à l’honneur</dt>
                <dd className="mt-s-1 font-bold">{edition.regionHonneur ?? '—'}</dd>
              </div>
              <div>
                <dt className="surtitre text-gris-600">Compteurs de votes</dt>
                <dd className="mt-s-1 font-bold">
                  {pilotee.regles?.affichageCompteurs === 'visibles'
                    ? 'Visibles'
                    : pilotee.regles?.affichageCompteurs === 'masques_derniere_journee'
                      ? 'Masqués le dernier jour'
                      : 'Masqués'}
                </dd>
              </div>
            </dl>
            <div className="mt-s-5 flex flex-wrap gap-s-3">
              <Link
                href="/admin/competition/editions"
                className="inline-flex min-h-cible items-center rounded-pilule border-2 border-gris-200 px-s-5 font-bold hover:border-noir"
              >
                Modifier les réglages
              </Link>
              {!edition.estPubliee && aLeDroit(session.role, 'configurerEdition') && (
                <form method="post" action="/admin/actions/publication">
                  <input type="hidden" name="editionId" value={edition.id} />
                  <input type="hidden" name="enLigne" value="oui" />
                  <button
                    type="submit"
                    className="min-h-cible rounded-pilule bg-rose-500 px-s-5 font-bold text-white hover:bg-rose-600"
                  >
                    Mettre en ligne
                  </button>
                </form>
              )}
            </div>
          </SectionPliable>

          {/* Candidates */}
          <SectionPliable
            titre="Candidates"
            resume={`${cands.total} candidate${cands.total > 1 ? 's' : ''}`}
            badge={
              <span className="text-petit text-gris-600">
                {cands.publiees} publiée{cands.publiees > 1 ? 's' : ''} · {cands.finalistes} finaliste{cands.finalistes > 1 ? 's' : ''}
              </span>
            }
          >
            <div className="grid gap-s-4 sm:grid-cols-3">
              <div className="rounded-champ bg-gris-50 p-s-4 text-center">
                <p className="font-display text-display-s">{cands.total}</p>
                <p className="text-petit text-gris-600">Inscrites</p>
              </div>
              <div className="rounded-champ bg-gris-50 p-s-4 text-center">
                <p className="font-display text-display-s">{cands.publiees}</p>
                <p className="text-petit text-gris-600">Publiées</p>
              </div>
              <div className="rounded-champ bg-gris-50 p-s-4 text-center">
                <p className="font-display text-display-s">{cands.finalistes}</p>
                <p className="text-petit text-gris-600">Finalistes</p>
              </div>
            </div>
            <Link
              href="/admin/competition/candidates"
              className="mt-s-5 inline-flex min-h-cible items-center rounded-pilule border-2 border-gris-200 px-s-5 font-bold hover:border-noir"
            >
              Gérer les candidates
            </Link>
          </SectionPliable>

          {/* Votes */}
          <SectionPliable
            titre="Votes"
            resume={`${anomalies.length} anomalie${anomalies.length !== 1 ? 's' : ''} ouverte${anomalies.length !== 1 ? 's' : ''}`}
            badge={
              anomalies.length > 0
                ? <BadgeEtat ton="avert">{anomalies.length} anomalie{anomalies.length > 1 ? 's' : ''}</BadgeEtat>
                : <BadgeEtat ton="succes">RAS</BadgeEtat>
            }
          >
            {anomalies.length > 0 && (
              <ul className="space-y-s-2">
                {anomalies.slice(0, 3).map((a) => (
                  <li key={String(a.id)} className="flex gap-s-3 rounded-champ bg-avert-50 p-s-3">
                    <AlertTriangle
                      size={18}
                      strokeWidth={2}
                      className="mt-0.5 shrink-0 text-avert-600"
                      aria-hidden="true"
                    />
                    <span className="text-petit font-bold">
                      {String(a.type).replace(/_/g, ' ')}
                      {a.numero ? ` · n° ${String(a.numero).padStart(2, '0')}` : ''}
                    </span>
                  </li>
                ))}
                {anomalies.length > 3 && (
                  <li className="text-petit text-gris-600">
                    et {anomalies.length - 3} autre{anomalies.length - 3 > 1 ? 's' : ''}…
                  </li>
                )}
              </ul>
            )}
            <Link
              href="/admin/competition/votes"
              className="mt-s-5 inline-flex min-h-cible items-center rounded-pilule border-2 border-gris-200 px-s-5 font-bold hover:border-noir"
            >
              Voir les votes
            </Link>
          </SectionPliable>

          {/* Jury */}
          <SectionPliable
            titre="Jury"
            resume={jury.jures > 0 ? `${jury.juresComplets} / ${jury.jures} jurés ont terminé` : 'Aucun juré'}
            badge={
              jury.jures === 0
                ? <BadgeEtat>Aucun juré</BadgeEtat>
                : jury.juresComplets >= jury.jures
                  ? <BadgeEtat ton="succes">Complet</BadgeEtat>
                  : <BadgeEtat ton="avert">{jury.juresComplets} / {jury.jures}</BadgeEtat>
            }
          >
            <div className="grid gap-s-4 sm:grid-cols-2">
              <div className="rounded-champ bg-gris-50 p-s-4 text-center">
                <p className="font-display text-display-s">
                  {jury.juresComplets} / {jury.jures}
                </p>
                <p className="text-petit text-gris-600">Jurés ayant tout validé</p>
              </div>
              <div className="rounded-champ bg-gris-50 p-s-4 text-center">
                <p className="font-display text-display-s">{jury.fichesValidees}</p>
                <p className="text-petit text-gris-600">Fiches validées sur {jury.fichesAttendues}</p>
              </div>
            </div>
            <Link
              href="/admin/competition/jury"
              className="mt-s-5 inline-flex min-h-cible items-center rounded-pilule border-2 border-gris-200 px-s-5 font-bold hover:border-noir"
            >
              Gérer le jury
            </Link>
          </SectionPliable>

          {/* Résultats */}
          <SectionPliable
            titre="Résultats"
            resume={
              edition.resultatsPubliesLe
                ? `Publiés le ${dateHeure(edition.resultatsPubliesLe)}`
                : `${satisfaits} / ${controles.length} conditions remplies`
            }
            badge={
              edition.resultatsPubliesLe
                ? <BadgeEtat ton="succes">Publiés</BadgeEtat>
                : tousSatisfaits
                  ? <BadgeEtat ton="avert">Prêts à publier</BadgeEtat>
                  : <BadgeEtat>En attente</BadgeEtat>
            }
          >
            <ul className="space-y-s-2">
              {controles.map((c) => (
                <li key={c.cle} className="flex gap-s-3">
                  {c.satisfait ? (
                    <Check size={18} strokeWidth={2.5} className="mt-0.5 shrink-0 text-succes" aria-hidden="true" />
                  ) : (
                    <X size={18} strokeWidth={2.5} className="mt-0.5 shrink-0 text-alerte" aria-hidden="true" />
                  )}
                  <span className="text-petit">
                    <span className="font-bold">{c.libelle}</span>
                    <span className="block text-gris-600">{c.detail}</span>
                  </span>
                </li>
              ))}
            </ul>
            <Link
              href="/admin/competition/resultats"
              className="mt-s-5 inline-flex min-h-cible items-center rounded-pilule border-2 border-gris-200 px-s-5 font-bold hover:border-noir"
            >
              Voir les classements
            </Link>
          </SectionPliable>
        </div>
      </div>
    </>
  );
}
