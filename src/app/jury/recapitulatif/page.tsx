import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { chargerNotation, jureParId, listeANoter } from '@/modules/jury/service';
import { sessionJure } from '@/modules/jury/session';
import { BoutonImprimer } from '@/ui/components/BoutonImprimer';
import { BadgeEtat } from '@/ui/primitives/Badge';

export const metadata: Metadata = { title: 'Récapitulatif de mes notes', robots: { index: false } };
export const dynamic = 'force-dynamic';

/** Récapitulatif en lecture seule des notes du juré.
 *  L'export PDF se fait par l'impression du navigateur : la page est mise en
 *  forme pour cela. Embarquer un générateur de PDF coûterait une dépendance
 *  lourde pour un usage qui arrive trois fois dans l'année. */
export default async function PageRecapitulatif() {
  const session = await sessionJure();
  if (!session) redirect('/jury');

  const jure = await jureParId(session.jureId);
  if (!jure) redirect('/jury');

  const lignes = await listeANoter(session.jureId);
  const notees = lignes.filter((l) => l.etat === 'validee' || l.etat === 'verrouillee');

  const details = await Promise.all(
    notees.map(async (l) => ({
      ligne: l,
      notation: await chargerNotation(session.jureId, l.participationId),
    })),
  );

  return (
    <div className="conteneur max-w-[860px] py-s-10">
      <div className="flex flex-wrap items-start justify-between gap-s-4 print:hidden">
        <Link href="/jury/liste" className="min-h-cible font-bold text-rose-600 underline">
          ← Liste des finalistes
        </Link>
        <BoutonImprimer />
      </div>

      <h1 className="mt-s-6 font-display text-display-m">Mes notes — édition {jure.annee}</h1>
      <p className="mt-s-2 text-gris-600">
        {jure.nom} · {notees.length} finaliste{notees.length > 1 ? 's' : ''} notée
        {notees.length > 1 ? 's' : ''} sur {lignes.length}
      </p>

      {notees.length === 0 ? (
        <p className="mt-s-8 rounded-bloc border-2 border-gris-200 p-s-8 text-center text-gris-600">
          Vous n’avez encore validé aucune notation.
        </p>
      ) : (
        <div className="mt-s-8 space-y-s-8">
          {details.map(({ ligne, notation }) =>
            notation ? (
              <section
                key={ligne.participationId}
                className="break-inside-avoid rounded-bloc border border-gris-200 bg-white p-s-6"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-s-3">
                  <h2 className="font-display text-titre-m">
                    {ligne.prenom} {ligne.nom}
                  </h2>
                  <BadgeEtat ton="succes">Validée</BadgeEtat>
                </div>
                <p className="mt-s-1 text-petit text-gris-600">
                  {ligne.categorie}
                  {ligne.zone ? ` · ${ligne.zone}` : ''} · finaliste n°{' '}
                  {String(ligne.numero).padStart(2, '0')}
                </p>

                <table className="mt-s-4 w-full border-collapse text-petit">
                  <thead>
                    <tr className="border-b border-gris-200 text-left">
                      <th scope="col" className="py-s-2">Critère</th>
                      <th scope="col" className="py-s-2">Coefficient</th>
                      <th scope="col" className="py-s-2">Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {notation.criteres.map((c) => (
                      <tr key={c.id} className="border-b border-gris-100 last:border-0">
                        <td className="py-s-2">
                          {c.nom}
                          {c.commentaire && (
                            <span className="block text-gris-600">« {c.commentaire} »</span>
                          )}
                        </td>
                        <td className="py-s-2">{c.poids}</td>
                        <td className="py-s-2 font-bold">
                          {c.valeur ?? '—'} / {c.noteMax}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {notation.commentaireGlobal && (
                  <p className="mt-s-4 rounded-champ bg-gris-50 p-s-4 text-petit">
                    <span className="block font-bold">Commentaire global</span>
                    {notation.commentaireGlobal}
                  </p>
                )}
              </section>
            ) : null,
          )}
        </div>
      )}
    </div>
  );
}
