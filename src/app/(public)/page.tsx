import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/** Page d'accueil provisoire. Elle est remplacée au lot 3 par l'accueil réel,
 *  piloté par editions.phase_courante (voir design/docs/SCREENS.md §1). */
export default function Page() {
  return (
    <main className="conteneur flex min-h-screen flex-col justify-center py-s-16">
      <p className="surtitre text-rose-600">Chantier en cours</p>
      <h1 className="font-display text-display-l mt-s-2">
        Splendide
        <br />
        <span className="text-rose-600">Compétition</span>
      </h1>
      <p className="mesure mt-s-6 text-corps-l text-encre2">
        Le site est en construction. L’accueil réel arrive au lot 3 : il changera de visage selon la
        phase de l’édition en cours.
      </p>
      <p className="mt-s-8">
        <Link
          href="/socle"
          data-cta
          className="inline-flex items-center rounded-pilule bg-rose-500 px-s-8 font-bold uppercase tracking-wide text-white transition-colors duration-normale hover:bg-rose-600"
        >
          Voir le socle du design system
        </Link>
      </p>
    </main>
  );
}
