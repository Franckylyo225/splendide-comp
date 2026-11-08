import type { Metadata } from 'next';
import { SectionEnPreparation } from '@/ui/components/SectionEnPreparation';

export const metadata: Metadata = {
  title: 'Espace presse',
  description: 'Communiqué, visuels, chiffres et contacts presse de Splendide Compétition.',
};

export default function PagePresse() {
  return (
    <SectionEnPreparation
      titre="Espace presse"
      explication="Le communiqué, les visuels en haute définition, les chiffres et les contacts presse seront téléchargeables ici. En attendant, nous vous envoyons le dossier sur demande."
      messageWhatsApp="Bonjour, je souhaite recevoir le kit presse de Splendide Compétition."
      liens={[{ href: '/actualites', libelle: 'Médias & actualités' }]}
    />
  );
}
