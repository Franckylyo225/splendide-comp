import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { editionsPubliees } from '@/modules/palmares/requetes';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Archives',
  description: 'Toutes les éditions de Splendide Compétition, année par année.',
};

const ETAT: Record<string, string> = {
  hors_saison: 'À venir',
  inscriptions_ouvertes: 'Inscriptions ouvertes',
  competition_en_cours: 'En cours',
  votes_ouverts: 'Votes ouverts',
  votes_clos: 'Votes clos',
  resultats: 'Terminée',
};

export default async function PageArchives() {
  const editions = await editionsPubliees();

  return (
    <div className="conteneur py-s-12 md:py-s-16">
      <h1 className="font-display text-display-l">Archives</h1>
      <p className="mesure mt-s-4 text-corps-l text-encre2">
        Chaque édition, ses finalistes, ses lauréates et ses chiffres.
      </p>

      <ul className="mt-s-10 grid gap-s-6 md:grid-cols-3">
        {editions.map((e) => (
          <li key={e.annee} className="rounded-bloc border-2 border-gris-200 p-s-6">
            <p className="surtitre text-rose-600">{ETAT[e.phase] ?? ''}</p>
            <h2 className="mt-s-2 font-display text-display-s">{e.libelle}</h2>
            {e.regionHonneur && (
              <p className="mt-s-2 text-gris-600">Région à l’honneur : {e.regionHonneur}</p>
            )}
            <div className="mt-s-5 flex flex-wrap gap-s-4">
              <Link
                href={`/edition/${e.annee}`}
                className="inline-flex min-h-cible items-center gap-s-2 font-bold text-rose-600 underline"
              >
                Le programme
                <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
              </Link>
              {e.resultatsPublies && (
                <Link
                  href={`/palmares/${e.annee}`}
                  className="inline-flex min-h-cible items-center gap-s-2 font-bold text-rose-600 underline"
                >
                  Le palmarès
                  <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
                </Link>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
