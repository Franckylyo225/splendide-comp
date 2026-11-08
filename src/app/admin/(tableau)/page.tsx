import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AlertTriangle } from 'lucide-react';
import { dateHeure } from '@/lib/format/date';
import { aLeDroit, sessionAdmin } from '@/modules/admin/auth';
import {
  anomaliesOuvertes,
  avancementJury,
  demandesNonTraitees,
  editionPilotee,
  gardeFousDesactives,
  indicateurs,
  topParCategorie,
  votesParHeure,
} from '@/modules/admin/tableau-de-bord';
import { AdminNav, TitreAdmin } from '@/ui/admin/AdminNav';
import { InterrupteurVotes } from '@/ui/admin/InterrupteurVotes';

export const metadata: Metadata = { title: 'Tableau de bord', robots: { index: false } };
export const dynamic = 'force-dynamic';

const MESSAGES: Record<string, string> = {
  confirmation: 'Phase inchangée : le mot CLOTURER n’a pas été saisi correctement.',
  droit: 'Votre rôle ne permet pas cette action.',
  phase: 'Phase inconnue.',
  edition: 'Édition introuvable.',
};

export default async function PageTableauDeBord({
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
      <p className="conteneur py-s-16">Aucune édition n’est encore enregistrée.</p>
    );
  }

  const edition = pilotee.edition;
  const [chiffres, heures, tops, anomalies, jury, demandes, manques] = await Promise.all([
    indicateurs(edition.id),
    votesParHeure(edition.id),
    topParCategorie(edition.id),
    anomaliesOuvertes(edition.id),
    avancementJury(edition.id),
    demandesNonTraitees(),
    gardeFousDesactives(edition.id),
  ]);

  const maxHeure = Math.max(1, ...heures.map((h) => h.n));

  return (
    <>
      <AdminNav
        active="tableau"
        edition={{
          annee: edition.annee,
          regionHonneur: edition.regionHonneur,
          phase: edition.phaseCourante,
        }}
        utilisateur={session}
        compteurs={{ votes: anomalies.length, demandes }}
        aVenir={['partenaires', 'contenus', 'demandes', 'journal']}
      />

      <div className="min-w-0 flex-1 p-s-6 md:p-s-10">
        <TitreAdmin
          titre="Tableau de bord"
          sousTitre={`Édition ${edition.annee}${
            pilotee.regles?.ouverture
              ? ` · votes depuis le ${dateHeure(pilotee.regles.ouverture)}`
              : ''
          }${
            pilotee.regles?.fermeture
              ? ` · clôture prévue le ${dateHeure(pilotee.regles.fermeture)}`
              : ''
          }`}
        />

        {/* Avertissement permanent : ce n'est pas une alerte au sens ARIA,
            qui sert aux messages transitoires. Le titre suffit à l'annoncer. */}
        {manques.length > 0 && (
          <section
            aria-labelledby="garde-fous"
            className="mt-s-6 rounded-bloc border-2 border-avert-500 bg-avert-50 p-s-5"
          >
            <h2 id="garde-fous" className="font-bold text-avert-900">
              Garde-fous désactivés pour la recette
            </h2>
            <ul className="mt-s-3 list-disc space-y-s-1 pl-s-6 text-avert-900">
              {manques.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
            <p className="mt-s-3 text-petit text-avert-900">
              À rallumer avant l’ouverture des votes : réglage « vérification par code » dans
              Éditions, et second facteur sur chaque compte sensible.
            </p>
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

        <div className="mt-s-6">
          <InterrupteurVotes
            editionId={edition.id}
            phase={edition.phaseCourante}
            autorise={aLeDroit(session.role, 'changerPhase')}
          />
        </div>

        {/* Indicateurs */}
        <ul className="mt-s-8 grid gap-s-4 sm:grid-cols-2 lg:grid-cols-3">
          {chiffres.map((c) => (
            <li key={c.cle} className="rounded-bloc border border-gris-200 bg-white p-s-5">
              <p className="surtitre text-gris-600">{c.libelle}</p>
              <p className="mt-s-2 font-display text-display-s">{c.valeur}</p>
              <p className="mt-s-1 text-petit text-gris-600">{c.detail}</p>
            </li>
          ))}
        </ul>

        {/* Votes par heure */}
        <section className="mt-s-8 rounded-bloc border border-gris-200 bg-white p-s-6">
          <h2 className="font-bold">
            Votes validés par heure · aujourd’hui{' '}
            <span className="font-normal text-gris-600">heure d’Abidjan</span>
          </h2>
          <div className="mt-s-5 flex h-[160px] items-end gap-[2px]" aria-hidden="true">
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
              'Aucun vote enregistré aujourd’hui.'}
          </p>
        </section>

        <div className="mt-s-8 grid gap-s-6 lg:grid-cols-2">
          {/* Anomalies */}
          <section className="rounded-bloc border border-gris-200 bg-white p-s-6">
            <h2 className="flex items-center justify-between gap-s-3 font-bold">
              Alertes d’anomalie
              <span className="rounded-pilule bg-avert-50 px-s-3 py-s-1 text-petit text-avert-900">
                {anomalies.length} ouverte{anomalies.length > 1 ? 's' : ''}
              </span>
            </h2>

            {anomalies.length === 0 ? (
              <p className="mt-s-4 text-gris-600">Rien à signaler pour l’instant.</p>
            ) : (
              <ul className="mt-s-4 space-y-s-3">
                {anomalies.map((a) => (
                  <li key={String(a.id)} className="flex gap-s-3 rounded-champ bg-avert-50 p-s-4">
                    <AlertTriangle
                      size={20}
                      strokeWidth={2}
                      className="mt-1 shrink-0 text-avert-600"
                      aria-hidden="true"
                    />
                    <span>
                      <span className="block font-bold text-avert-900">
                        {String(a.type).replace(/_/g, ' ')}
                        {a.numero ? ` · finaliste n° ${String(a.numero).padStart(2, '0')}` : ''}
                      </span>
                      <span className="block text-petit text-avert-900">
                        {Object.entries(a.details ?? {})
                          .map(([k, v]) => `${k.replace(/_/g, ' ')} : ${String(v)}`)
                          .join(' · ')}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Jury et demandes */}
          <section className="space-y-s-6">
            <div className="rounded-bloc border border-gris-200 bg-white p-s-6">
              <h2 className="font-bold">Notation du jury</h2>
              <p className="mt-s-3 font-display text-display-s">
                {jury.juresComplets} / {jury.jures}
              </p>
              <p className="text-petit text-gris-600">jurés ayant tout validé</p>
              <p className="mt-s-3 text-petit text-gris-600">
                {jury.fichesValidees} fiches validées sur {jury.fichesAttendues}
              </p>
            </div>

            <div className="rounded-bloc border border-gris-200 bg-white p-s-6">
              <h2 className="font-bold">Demandes non traitées</h2>
              <p className="mt-s-3 font-display text-display-s">{demandes}</p>
            </div>
          </section>
        </div>

        {/* Top 5 par catégorie */}
        <div className="mt-s-8 grid gap-s-6 lg:grid-cols-2">
          {tops.map(({ categorie, top }) => (
            <section key={categorie} className="rounded-bloc border border-gris-200 bg-white p-s-6">
              <h2 className="font-bold">
                Top 5 · <span className="text-rose-600">{categorie}</span>
              </h2>
              <ol className="mt-s-4 space-y-s-2">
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
      </div>
    </>
  );
}
