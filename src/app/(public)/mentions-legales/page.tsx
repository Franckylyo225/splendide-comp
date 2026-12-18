import type { Metadata } from 'next';
import { CONTACT } from '@/lib/contact';
import { PageLegale, type SectionLegale } from '@/ui/components/PageLegale';

export const metadata: Metadata = {
  title: 'Mentions légales',
  description: 'Éditeur, contacts et hébergement du site de Splendide Compétition.',
};

const SECTIONS: SectionLegale[] = [
  {
    id: 'editeur',
    titre: 'Éditeur du site',
    contenu: (
      <>
        <p>
          ENTREPRISE GOULI-CO, société ivoirienne de marketing opérationnel et de services
          (communication, évènementiel, distribution, arts).
        </p>
        <p>Cofondateurs : Djedje Bagnon Wilfried et Gouli Lou Djero Armel-Nadège épouse Djedje.</p>
        <p>
          Forme juridique, capital et numéro d’immatriculation :{' '}
          <span className="rounded-champ bg-avert-50 px-s-2 py-s-1 text-avert-900">
            à compléter par ENTREPRISE GOULI-CO
          </span>
        </p>
      </>
    ),
  },
  {
    id: 'contacts',
    titre: 'Contacts',
    contenu: (
      <>
        <p>
          WhatsApp : {CONTACT.whatsapp} · Téléphone : {CONTACT.second}
        </p>
        <ul className="list-disc space-y-s-1 pl-s-6">
          {CONTACT.bureaux.map((b) => (
            <li key={b.ville}>
              {b.ville} — {b.adresse}
            </li>
          ))}
        </ul>
        <p>
          Site de l’entreprise :{' '}
          <a href={CONTACT.siteGouliCo} className="font-bold text-rose-600 underline" rel="noreferrer">
            goulico.ci
          </a>
        </p>
      </>
    ),
  },
  {
    id: 'publication',
    titre: 'Directeur de la publication',
    contenu: (
      <p>
        <span className="rounded-champ bg-avert-50 px-s-2 py-s-1 text-avert-900">
          à désigner par ENTREPRISE GOULI-CO
        </span>
      </p>
    ),
  },
  {
    id: 'hebergement',
    titre: 'Hébergement',
    contenu: (
      <p>
        <span className="rounded-champ bg-avert-50 px-s-2 py-s-1 text-avert-900">
          à compléter à la mise en ligne : nom, adresse et contact de l’hébergeur
        </span>
      </p>
    ),
  },
  {
    id: 'propriete',
    titre: 'Propriété intellectuelle',
    contenu: (
      <p>
        Les marques, logos, textes, photographies et vidéos présents sur ce site appartiennent à
        ENTREPRISE GOULI-CO ou aux personnes qui en ont autorisé la publication. Toute reproduction sans
        autorisation est interdite.
      </p>
    ),
  },
];

export default function PageMentions() {
  return (
    <PageLegale
      titre="Mentions légales"
      avertissement="Trois informations restent à fournir par ENTREPRISE GOULI-CO avant la mise en ligne : l’immatriculation, le directeur de la publication et l’hébergeur."
      sections={SECTIONS}
    />
  );
}
