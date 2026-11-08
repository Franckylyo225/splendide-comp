import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { avancement, jureParId, listeANoter, type EtatNotation } from '@/modules/jury/service';
import { sessionJure } from '@/modules/jury/session';
import { BadgeEtat } from '@/ui/primitives/Badge';

export const metadata: Metadata = { title: 'Finalistes à noter', robots: { index: false } };
export const dynamic = 'force-dynamic';

const ETAT_LIBELLE: Record<EtatNotation, string> = {
  a_noter: 'À noter',
  brouillon: 'Brouillon',
  validee: 'Validée',
  verrouillee: 'Verrouillée',
};

const ETAT_TON: Record<EtatNotation, 'neutre' | 'succes' | 'avert'> = {
  a_noter: 'neutre',
  brouillon: 'avert',
  validee: 'succes',
  verrouillee: 'succes',
};

const ACTION: Record<EtatNotation, string> = {
  a_noter: 'Noter',
  brouillon: 'Reprendre',
  validee: 'Voir',
  verrouillee: 'Voir',
};

export default async function PageListeJury({
  searchParams,
}: {
  searchParams: Promise<{ filtre?: string }>;
}) {
  const session = await sessionJure();
  if (!session) redirect('/jury');

  const jure = await jureParId(session.jureId);
  if (!jure) redirect('/jury');

  const { filtre } = await searchParams;
  const lignes = await listeANoter(session.jureId);
  const compte = avancement(lignes);

  const filtres = [
    { cle: 'toutes', libelle: 'Toutes', n: compte.total },
    { cle: 'a_noter', libelle: 'À noter', n: compte.aNoter },
    { cle: 'brouillon', libelle: 'Brouillons', n: compte.brouillons },
    { cle: 'validee', libelle: 'Validées', n: compte.validees },
  ];
  const actif = filtre ?? 'toutes';
  const affichees =
    actif === 'toutes'
      ? lignes
      : lignes.filter((l) =>
          actif === 'validee' ? l.etat === 'validee' || l.etat === 'verrouillee' : l.etat === actif,
        );

  return (
    <div className="conteneur py-s-10">
      <div className="flex flex-wrap items-start justify-between gap-s-4">
        <div>
          <p className="surtitre text-rose-600">Espace jury · Édition {jure.annee}</p>
          <h1 className="mt-s-2 font-display text-display-m">Finalistes à noter</h1>
          <p className="mt-s-3 text-gris-600">
            Notez chaque finaliste selon les critères de la grille. Après validation, vos notes sont
            définitives.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-s-4">
          <span className="font-bold">{jure.nom}</span>
          <Link
            href="/jury/recapitulatif"
            className="min-h-cible font-bold text-rose-600 underline"
          >
            Mes notes
          </Link>
          <form method="post" action="/jury/deconnexion">
            <button
              type="submit"
              className="min-h-cible rounded-pilule border-2 border-gris-200 px-s-5 font-bold hover:border-noir"
            >
              Déconnexion
            </button>
          </form>
        </div>
      </div>

      <div className="mt-s-8 flex flex-wrap items-center gap-s-4">
        <p className="font-display text-titre-m">
          {compte.validees} / {compte.total} validées
        </p>
        {compte.brouillons > 0 && (
          <BadgeEtat ton="avert">{compte.brouillons} brouillon{compte.brouillons > 1 ? 's' : ''}</BadgeEtat>
        )}
        {jure.notationClotureeLe && <BadgeEtat ton="neutre">Notation close</BadgeEtat>}
      </div>

      <nav aria-label="Filtrer" className="mt-s-6">
        <ul className="flex flex-wrap gap-s-2">
          {filtres.map((f) => (
            <li key={f.cle}>
              <Link
                href={`/jury/liste?filtre=${f.cle}`}
                aria-current={actif === f.cle ? 'true' : undefined}
                className={`inline-flex min-h-cible items-center rounded-pilule px-s-5 font-bold ${
                  actif === f.cle ? 'bg-noir text-white' : 'border-2 border-gris-200 bg-white'
                }`}
              >
                {f.libelle} · {f.n}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-s-6 overflow-x-auto rounded-bloc border border-gris-200 bg-white">
        <table className="w-full min-w-[640px] border-collapse">
          <caption className="sr-only">
            Finalistes des catégories qui vous sont affectées, et l’état de votre notation
          </caption>
          <thead>
            <tr className="border-b border-gris-200 text-left">
              {['Finaliste', 'Catégorie', 'Zone', 'État', 'Action'].map((t) => (
                <th key={t} scope="col" className="px-s-5 py-s-3 text-micro uppercase tracking-wide text-gris-600">
                  {t}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {affichees.map((l) => (
              <tr key={l.participationId} className="border-b border-gris-100 last:border-0">
                <td className="px-s-5 py-s-4">
                  <span className="block font-bold">
                    {l.prenom} {l.nom}
                  </span>
                  <span className="block text-petit text-gris-600">
                    Finaliste n° {String(l.numero).padStart(2, '0')}
                  </span>
                </td>
                <td className="px-s-5 py-s-4">{l.categorie}</td>
                <td className="px-s-5 py-s-4 text-gris-600">{l.zone ?? '—'}</td>
                <td className="px-s-5 py-s-4">
                  <BadgeEtat ton={ETAT_TON[l.etat]}>{ETAT_LIBELLE[l.etat]}</BadgeEtat>
                </td>
                <td className="px-s-5 py-s-4">
                  <Link
                    href={`/jury/noter/${l.participationId}`}
                    className="inline-flex min-h-cible items-center gap-s-2 font-bold text-rose-600 underline"
                  >
                    {ACTION[l.etat]}
                    <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {affichees.length === 0 && (
          <p className="p-s-8 text-center text-gris-600">Aucune finaliste dans ce filtre.</p>
        )}
      </div>
    </div>
  );
}
