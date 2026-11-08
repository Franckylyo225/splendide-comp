import type { Metadata } from 'next';
import { lienWhatsApp } from '@/lib/contact';
import { PageHero } from '@/ui/components/PageHero';
import { SectionEnPreparation } from '@/ui/components/SectionEnPreparation';

export const metadata: Metadata = {
  title: 'Devenir partenaire',
  description: 'Associer votre marque à la première compétition commerciale féminine de Côte d’Ivoire.',
};

export default function PagePartenaire() {
  return (
    <>
      <PageHero
        surtitre="Partenariats"
        titre="Associez votre marque"
        accent="aux femmes qui vendent"
        sousTitre="Splendide Compétition est la première compétition commerciale féminine de Côte d’Ivoire, suivie à la télévision, à la radio et sur les réseaux."
        filAriane={[{ libelle: 'Devenir partenaire' }]}
        hauteur="haute"
        photoAttendue="Mur de presse aux logos des partenaires, lauréates et officiels devant, soirée de cérémonie."
        action={{ libelle: 'Nous contacter', href: lienWhatsApp('Bonjour, je souhaite échanger au sujet d’un partenariat.'), ton: 'wa' as const }}
      />
      <SectionEnPreparation
        explication="Le dossier de partenariat et le formulaire de contact arrivent prochainement. D’ici là, écrivez-nous : nous vous transmettons le dossier de l’édition en cours."
        messageWhatsApp="Bonjour, je souhaite recevoir le dossier de partenariat de Splendide Compétition."
        liens={[{ href: '/le-concept', libelle: 'Le concept' }]}
      />
    </>
  );
}
