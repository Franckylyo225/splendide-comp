import Image from 'next/image';
import Link from 'next/link';

export const metadata = {
  robots: { index: false, follow: false },
};

/** L'espace jury a sa propre chrome : sobre, sans navigation publique, sans
 *  rien qui rappelle le classement ou les votes. */
export default function LayoutJury({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-gris-50">
      <header className="bg-nuit-900 text-white">
        <div className="conteneur flex h-16 items-center justify-between gap-s-4">
          <Link href="/jury/liste" className="flex items-center gap-s-3">
            <Image
              src="/logos/splendide-wordmark-blanc.png"
              alt="Splendide Compétition"
              width={240}
              height={88}
              className="h-8 w-auto"
            />
            <span className="hidden text-petit text-gris-400 sm:inline">Espace jury</span>
          </Link>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-nuit-900 py-s-5 text-petit text-gris-500">
        <div className="conteneur">
          Vous ne voyez ni les votes du public, ni les notes des autres jurés, ni le classement.
        </div>
      </footer>
    </div>
  );
}
