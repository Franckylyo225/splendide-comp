import type { Metadata } from 'next';
import Link from 'next/link';
import { CONTACT } from '@/lib/contact';
import { PageLegale, type SectionLegale } from '@/ui/components/PageLegale';

export const metadata: Metadata = {
  title: 'Politique de confidentialité',
  description:
    'Quelles données Splendide Compétition traite, pourquoi, combien de temps, et comment exercer vos droits.',
};

/** Ce texte décrit ce que le site fait réellement (registre du brief §14.2).
 *  Il n'anticipe rien : chaque traitement listé existe dans le code. */
const SECTIONS: SectionLegale[] = [
  {
    id: 'responsable',
    titre: 'Responsable du traitement',
    contenu: (
      <p>
        Gouli &amp; Co, entreprise ivoirienne, bureaux à Abidjan Yopougon (Ananeraie Antenne) et à
        Gagnoa (Hévéa 3, carrefour Onybabré). Contact : {CONTACT.whatsapp}.
      </p>
    ),
  },
  {
    id: 'cadre',
    titre: 'Cadre légal',
    contenu: (
      <p>
        Loi ivoirienne n° 2013-450 relative à la protection des données à caractère personnel, et
        formalités auprès de l’ARTCI.
      </p>
    ),
  },
  {
    id: 'votants',
    titre: 'Si vous votez',
    contenu: (
      <>
        <p>
          <strong>Ce que nous conservons :</strong> votre numéro de téléphone sous forme hachée,
          jamais en clair, ses quatre derniers chiffres pour le support, l’indicatif du pays, la
          date et l’heure du vote, une adresse IP tronquée et une empreinte technique de navigateur.
        </p>
        <p>
          <strong>Pourquoi :</strong> garantir qu’un numéro ne vote qu’une fois par catégorie et par
          jour, et détecter les tentatives de fraude.
        </p>
        <p>
          <strong>Combien de temps :</strong> six mois après la proclamation des résultats, puis
          suppression. Seuls les totaux anonymes sont conservés au-delà.
        </p>
        <p>
          <strong>Jamais :</strong> votre numéro n’est publié, ni cédé, ni utilisé pour vous
          envoyer de la publicité.
        </p>
      </>
    ),
  },
  {
    id: 'candidates',
    titre: 'Si vous êtes candidate',
    contenu: (
      <>
        <p>
          Nous traitons votre identité, vos coordonnées, votre activité, votre niveau d’études,
          votre photo, votre vidéo de vente et votre chiffre d’affaires réalisé pendant la
          compétition.
        </p>
        <p>
          Chaque publication dépend d’un consentement distinct, que vous donnez par écrit : nom et
          photo, vidéo, niveau d’études, chiffre d’affaires, usage dans la communication future. Un
          consentement refusé fait disparaître l’information du site ; elle n’est jamais remplacée
          par autre chose.
        </p>
        <p>
          Votre pièce d’identité sert uniquement à vérifier votre identité et votre âge. Elle n’est
          accessible à aucun visiteur du site et elle est supprimée après la cérémonie.
        </p>
      </>
    ),
  },
  {
    id: 'mesure',
    titre: 'Mesure d’audience',
    contenu: (
      <p>
        Nous mesurons la fréquentation sans cookie et sans donnée personnelle. Aucun profil n’est
        constitué, aucune donnée n’est transmise à une régie publicitaire. C’est pourquoi ce site
        n’affiche pas de bandeau de consentement.
      </p>
    ),
  },
  {
    id: 'droits',
    titre: 'Vos droits',
    contenu: (
      <p>
        Vous pouvez demander l’accès à vos données, leur rectification ou leur suppression en nous
        écrivant sur WhatsApp au {CONTACT.whatsapp}. Pour un vote, précisez les quatre derniers
        chiffres de votre numéro : c’est la seule information en clair dont nous disposons.
      </p>
    ),
  },
  {
    id: 'liens',
    titre: 'Documents liés',
    contenu: (
      <p>
        <Link href="/reglement-des-votes" className="font-bold text-rose-600 underline">
          Règlement des votes
        </Link>{' '}
        ·{' '}
        <Link href="/conditions-participation" className="font-bold text-rose-600 underline">
          Conditions de participation
        </Link>{' '}
        ·{' '}
        <Link href="/mentions-legales" className="font-bold text-rose-600 underline">
          Mentions légales
        </Link>
      </p>
    ),
  },
];

export default function PageConfidentialite() {
  return (
    <PageLegale
      titre="Politique de confidentialité"
      chapo="Cette page décrit les données réellement traitées par le site, et rien d’autre."
      avertissement="Projet : ce texte doit être relu et validé par un juriste, et la formalité ARTCI accomplie, avant l’ouverture des votes."
      sections={SECTIONS}
    />
  );
}
