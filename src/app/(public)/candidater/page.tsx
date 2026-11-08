import type { Metadata } from 'next';
import { SectionEnPreparation } from '@/ui/components/SectionEnPreparation';

export const metadata: Metadata = {
  title: 'Candidater',
  description:
    'Comment s’inscrire à Splendide Compétition : critères, catégories et marche à suivre.',
};

export default function PageCandidater() {
  return (
    <SectionEnPreparation
      titre="Tu veux participer ?"
      explication="La page d’inscription complète — test d’éligibilité, catégories, étapes et marche à suivre — arrive bientôt. En attendant, écris-nous sur WhatsApp : on te dit tout de suite si tu peux t’inscrire."
      messageWhatsApp="Bonjour, je veux participer à Splendide Compétition. Puis-je m’inscrire ?"
      liens={[
        { href: '/conditions-participation', libelle: 'Les conditions' },
        { href: '/le-concept', libelle: 'Le concept' },
      ]}
    />
  );
}
