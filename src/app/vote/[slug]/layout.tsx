import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { getEditionCourante } from '@/modules/edition/courante';
import { partenairesInstitutionnels } from '@/modules/edition/partenaires';
import { Footer } from '@/ui/components/Footer';
import { Header } from '@/ui/components/Header';

/** Le parcours de vote a sa propre chrome.
 *  Sur mobile, une barre minimale : un retour et le logo, rien qui détourne du
 *  bouton Voter. Sur ordinateur, la navigation complète du site. */
export default async function LayoutVote({ children }: { children: React.ReactNode }) {
  const edition = await getEditionCourante();
  const partenaires = edition ? await partenairesInstitutionnels(edition.id) : [];

  return (
    <>
      <div className="md:hidden">
        <div className="flex h-14 items-center gap-s-2 border-b border-gris-200 bg-white px-s-2">
          <Link
            href={edition ? `/edition/${edition.annee}/finalistes` : '/'}
            aria-label="Revenir aux finalistes"
            className="flex h-11 w-11 items-center justify-center rounded-pilule"
          >
            <ArrowLeft size={24} strokeWidth={2} aria-hidden="true" />
          </Link>
          <Link href="/" className="mx-auto pr-11" aria-label="Splendide Compétition, accueil">
            <Image
              src="/logos/splendide-wordmark.png"
              alt="Splendide Compétition"
              width={240}
              height={88}
              priority
              className="h-8 w-auto"
            />
          </Link>
        </div>
      </div>

      <div className="hidden md:block">
        <Header showVote={false} anneeEdition={edition?.annee} active="edition" />
      </div>

      <main>{children}</main>

      <Footer partenairesInstitutionnels={partenaires} annee={edition?.annee} />
    </>
  );
}
