import type { Metadata } from 'next';
import { SectionEnPreparation } from '@/ui/components/SectionEnPreparation';

export const metadata: Metadata = {
  title: 'Devenir partenaire',
  description:
    'Associer votre marque à la première compétition commerciale féminine de Côte d’Ivoire.',
};

export default function PagePartenaire() {
  return (
    <SectionEnPreparation
      titre="Devenir partenaire"
      explication="Le dossier de partenariat et le formulaire de contact arrivent prochainement. D’ici là, écrivez-nous : nous vous transmettons le dossier de l’édition en cours."
      messageWhatsApp="Bonjour, je souhaite recevoir le dossier de partenariat de Splendide Compétition."
      liens={[{ href: '/le-concept', libelle: 'Le concept' }]}
    />
  );
}
