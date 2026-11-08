import type { Metadata } from 'next';
import { PageHero } from '@/ui/components/PageHero';
import { SectionEnPreparation } from '@/ui/components/SectionEnPreparation';

export const metadata: Metadata = {
  title: 'Espace presse',
  description: 'Communiqué, visuels, chiffres et contacts presse de Splendide Compétition.',
};

export default function PagePresse() {
  return (
    <>
      <PageHero
        surtitre="Espace presse"
        titre="Le kit presse"
        accent="communiqué, visuels, chiffres"
        sousTitre="Tout ce qu’il faut pour écrire sur Splendide Compétition, sans attendre notre réponse."
        filAriane={[{ libelle: 'Espace presse' }]}
        hauteur="moyenne"
        photoAttendue="Conférence de presse : les fondateurs devant le mur de logos, journalistes au premier plan."
      />
      <SectionEnPreparation
        explication="Le communiqué, les visuels en haute définition, les chiffres et les contacts presse seront téléchargeables ici. En attendant, nous vous envoyons le dossier sur demande."
        messageWhatsApp="Bonjour, je souhaite recevoir le kit presse de Splendide Compétition."
        liens={[{ href: '/actualites', libelle: 'Médias & actualités' }]}
      />
    </>
  );
}
