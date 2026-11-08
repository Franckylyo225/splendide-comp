import { getEditionCourante } from '@/modules/edition/courante';
import { partenairesInstitutionnels } from '@/modules/edition/partenaires';
import { Footer } from '@/ui/components/Footer';
import { Header, type EntreeActive } from '@/ui/components/Header';

/** Gabarit du site public : en-tête, contenu, pied de page.
 *  L'espace jury et le back-office ont leurs propres gabarits, sans navigation. */
export default async function LayoutPublic({ children }: { children: React.ReactNode }) {
  const edition = await getEditionCourante();
  const partenaires = edition ? await partenairesInstitutionnels(edition.id) : [];

  return (
    <>
      <Header
        showVote={edition?.votesOuverts ?? false}
        anneeEdition={edition?.annee}
        active={'autre' as EntreeActive}
      />
      <div className="min-h-[60vh]">{children}</div>
      <Footer partenairesInstitutionnels={partenaires} annee={edition?.annee} />
    </>
  );
}
