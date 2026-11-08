import type { Metadata } from 'next';
import { lienWhatsApp } from '@/lib/contact';
import { PageHero } from '@/ui/components/PageHero';
import { SectionEnPreparation } from '@/ui/components/SectionEnPreparation';

export const metadata: Metadata = {
  title: 'Candidater',
  description: 'Comment s’inscrire à Splendide Compétition : critères, catégories et marche à suivre.',
};

export default function PageCandidater() {
  return (
    <>
      <PageHero
        surtitre="Inscription 100 % gratuite"
        titre="Tu sais vendre ?"
        accent="Inscris-toi."
        sousTitre="Tu as entre 20 et 40 ans ? Avec ou sans diplôme, il y a une catégorie pour toi."
        filAriane={[{ libelle: 'Candidater' }]}
        hauteur="haute"
        photoAttendue="Une jeune femme se filme au téléphone en train de vendre un produit dans sa boutique."
        action={{ libelle: 'M’inscrire sur WhatsApp', href: lienWhatsApp('Bonjour, je veux participer à Splendide Compétition.'), ton: 'wa' as const }}
      />
      <SectionEnPreparation
        explication="La page d’inscription complète — test d’éligibilité, catégories, étapes et marche à suivre — arrive bientôt. En attendant, écris-nous sur WhatsApp : on te dit tout de suite si tu peux t’inscrire."
        messageWhatsApp="Bonjour, je veux participer à Splendide Compétition. Puis-je m’inscrire ?"
        liens={[
        { href: '/conditions-participation', libelle: 'Les conditions' },
        { href: '/le-concept', libelle: 'Le concept' },
      ]}
      />
    </>
  );
}
