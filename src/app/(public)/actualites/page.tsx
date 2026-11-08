import type { Metadata } from 'next';
import { SectionEnPreparation } from '@/ui/components/SectionEnPreparation';

export const metadata: Metadata = {
  title: 'Médias & actualités',
  description: 'Actualités, passages TV et radio, galerie et kit presse de Splendide Compétition.',
};

export default function PageActualites() {
  return (
    <SectionEnPreparation
      titre="Médias & actualités"
      explication="Les articles, les passages TV et radio, la galerie et le kit presse seront publiés ici. Journalistes : écrivez-nous, nous vous envoyons les éléments directement."
      messageWhatsApp="Bonjour, je suis journaliste et je souhaite des informations sur Splendide Compétition."
      liens={[{ href: '/archives', libelle: 'Les éditions passées' }]}
    />
  );
}
