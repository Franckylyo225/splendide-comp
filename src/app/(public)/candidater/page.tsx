import type { Metadata } from 'next';
import { lienWhatsApp } from '@/lib/contact';
import { PageHero } from '@/ui/components/PageHero';
import { SectionEnPreparation } from '@/ui/components/SectionEnPreparation';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Candidater',
  description: "Comment s'inscrire à Splendide Compétition : critères, catégories et marche à suivre.",
};

/** Les candidates sont sélectionnées par l'équipe : la page explique comment
 *  manifester son intérêt sans promettre une inscription en ligne. */
export default async function PageCandidater() {
  return (
    <>
      <PageHero
        surtitre="Tu veux participer ?"
        titre="Tu sais vendre ?"
        accent="Fais-toi connaître."
        sousTitre="Les candidates sont sélectionnées par l'équipe Splendide. Contacte-nous sur WhatsApp pour manifester ton intérêt."
        filAriane={[{ libelle: 'Candidater' }]}
        hauteur="haute"
        photoUrl="/pages/candidater.webp"
        photoAttendue="Une jeune femme se filme au téléphone en train de vendre un produit dans sa boutique."
        action={{
          libelle: 'Nous contacter sur WhatsApp',
          href: lienWhatsApp('Bonjour, je veux participer à Splendide Compétition.'),
          ton: 'wa' as const,
        }}
        actionSecondaire={{ libelle: 'Les conditions à remplir', href: '/conditions-participation' }}
      />

      <SectionEnPreparation
        explication="Les candidates sont présélectionnées par l'équipe Splendide Compétition. Écris-nous sur WhatsApp pour manifester ton intérêt : on te dit tout de suite si tu remplis les conditions. Tu peux aussi consulter les critères et préparer ta vidéo de vente de 3 minutes."
        messageWhatsApp="Bonjour, je veux participer à Splendide Compétition. Puis-je m'inscrire ?"
        liens={[
          { href: '/conditions-participation', libelle: 'Les conditions' },
          { href: '/le-concept', libelle: 'Le concept' },
        ]}
      />
    </>
  );
}
