import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { editionsPubliees } from '@/modules/palmares/requetes';
import { PageHero } from '@/ui/components/PageHero';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Archives',
  description: 'Toutes les éditions de Splendide Compétition, année par année.',
};

export default async function PageArchives() {
  const editions = await editionsPubliees();

  const plusAncienne = editions[editions.length - 1]?.annee;

  return (
    <>
      <PageHero
        surtitre="Archives"
        titre="Toutes les éditions"
        accent={plusAncienne ? `depuis ${plusAncienne}` : undefined}
        sousTitre="Revois les lauréates, les chiffres et les images de chaque édition de Splendide Compétition."
        filAriane={[{ libelle: 'Archives' }]}
        hauteur="moyenne"
        photoAttendue="Cérémonie 2025 : finalistes sur scène sous un éclairage rose, public au premier plan."
      />

      <div className="conteneur py-s-12 md:py-s-16">
      <ul className="grid gap-s-6 md:grid-cols-3">
        {editions.map((e) => (
          <li key={e.annee} className="rounded-bloc border-2 border-gris-200 p-s-6">
            {/* Une édition dont les résultats sont proclamés est terminée ;
                les autres sont en cours. Les dates diraient davantage, mais
                une archive n'a pas besoin de ce détail. */}
            <p className="surtitre text-rose-600">
              {e.resultatsPublies ? 'Terminée' : 'En cours'}
            </p>
            <h2 className="mt-s-2 font-display text-display-s">{e.libelle}</h2>
            {e.description && (
              <p className="mt-s-2 line-clamp-3 whitespace-pre-line text-gris-600">
                {e.description}
              </p>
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
    </>
  );
}
