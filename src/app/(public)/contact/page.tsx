import type { Metadata } from 'next';
import Link from 'next/link';
import { MessageCircle, Phone } from 'lucide-react';
import { CONTACT, lienWhatsApp } from '@/lib/contact';
import { donneesAccueil } from '@/modules/edition/accueil';
import { FaqListe } from '@/ui/components/BlocsAccueil';
import { PageHero } from '@/ui/components/PageHero';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Contact',
  description:
    'Joindre Splendide Compétition et Gouli & Co : WhatsApp, téléphone, bureaux d’Abidjan Yopougon et de Gagnoa.',
};

const MOTIFS = [
  {
    cle: 'vote',
    titre: 'Problème pour voter',
    detail: 'Code non reçu, bouton bloqué…',
    message: 'Bonjour, j’ai un problème pour voter : ',
  },
  {
    cle: 'candidate',
    titre: 'Je veux participer',
    detail: 'Inscription, conditions, dates',
    message: 'Bonjour, je veux participer à Splendide Compétition.',
  },
  {
    cle: 'partenaire',
    titre: 'Je suis une entreprise',
    detail: 'Partenariat, sponsoring',
    message: 'Bonjour, je souhaite échanger au sujet d’un partenariat.',
  },
  {
    cle: 'presse',
    titre: 'Je suis journaliste',
    detail: 'Interviews, kit presse',
    message: 'Bonjour, je suis journaliste et je souhaite des informations.',
  },
] as const;

/** FAQ de support du vote. Elle double la FAQ de l'accueil avec les cas
 *  concrets que l'équipe recevra par WhatsApp pendant la finale. */
const FAQ_SUPPORT = [
  {
    q: 'Je n’ai pas reçu le code',
    r: 'Attends 30 secondes, puis appuie sur « Recevoir par SMS ». Vérifie aussi que ton numéro est bien écrit : il compte 10 chiffres et commence par 01, 05 ou 07.',
  },
  {
    q: 'Mon numéro n’est pas ivoirien',
    r: 'Les votes sont ouverts à la Côte d’Ivoire et à une liste de pays de la diaspora, publiée dans le règlement. Si ton pays n’y est pas, tu ne peux pas voter cette année.',
  },
  {
    q: 'Le bouton dit « déjà voté »',
    r: 'Tu as déjà voté aujourd’hui dans cette catégorie. Tu peux voter dans l’autre catégorie tout de suite, et de nouveau demain à partir de 00 h 00.',
  },
  {
    q: 'Mon vote a-t-il bien été compté ?',
    r: 'Si tu as vu l’écran « Merci ! », ton vote est enregistré. En cas de doute, réessaie : un même numéro ne peut pas voter deux fois le même jour dans la même catégorie.',
  },
];

export default async function PageContact({
  searchParams,
}: {
  searchParams: Promise<{ motif?: string }>;
}) {
  const { motif } = await searchParams;
  const donnees = await donneesAccueil();
  const choisi = MOTIFS.find((m) => m.cle === motif);

  return (
    <>
      <PageHero
        surtitre="Contact"
        titre="Écris-nous."
        accent="On te répond vite."
        sousTitre={`Le plus rapide : WhatsApp, au ${CONTACT.whatsapp}. Tu peux aussi passer à nos bureaux de Yopougon ou de Gagnoa.`}
        filAriane={[{ libelle: 'Contact' }]}
        hauteur="moyenne"
        photoAttendue="L’équipe Gouli & Co au bureau de Yopougon, téléphone en main, ambiance accueillante."
        action={{
          libelle: 'Écrire sur WhatsApp',
          href: lienWhatsApp('Bonjour,'),
          ton: 'wa',
        }}
      />

      <section className="conteneur py-s-12 md:py-s-16">
        <h2 className="font-display text-display-s">Choisis d’abord ce qui t’amène</h2>

        <ul className="mt-s-6 grid gap-s-4 sm:grid-cols-2">
          {MOTIFS.map((m) => (
            <li key={m.cle}>
              <a
                href={lienWhatsApp(m.message)}
                data-cta
                className={`flex h-full flex-col justify-center rounded-bloc border-2 p-s-5 transition-colors duration-normale ${
                  choisi?.cle === m.cle
                    ? 'border-rose-600 bg-rose-50'
                    : 'border-gris-200 hover:border-noir'
                }`}
              >
                <span className="font-bold">{m.titre}</span>
                <span className="mt-s-1 text-petit text-gris-600">{m.detail}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      {/* Coordonnées */}
      <section className="conteneur pb-s-16">
        <div className="grid gap-s-8 rounded-bloc bg-gris-50 p-s-8 md:grid-cols-3">
          <div>
            <p className="surtitre text-gris-600">WhatsApp</p>
            <a
              href={lienWhatsApp()}
              className="mt-s-3 inline-flex min-h-[48px] items-center gap-s-2 rounded-pilule bg-wa px-s-6 font-bold text-noir"
            >
              <MessageCircle size={20} strokeWidth={2} aria-hidden="true" />
              {CONTACT.whatsapp}
            </a>
          </div>

          <div>
            <p className="surtitre text-gris-600">Par téléphone</p>
            <p className="mt-s-3 space-y-s-2">
              {[CONTACT.whatsapp, CONTACT.second].map((n) => (
                <a
                  key={n}
                  href={`tel:${n.replace(/\s/g, '')}`}
                  className="flex min-h-cible items-center gap-s-2 font-bold hover:text-rose-600"
                >
                  <Phone size={18} strokeWidth={2} aria-hidden="true" />
                  {n}
                </a>
              ))}
            </p>
          </div>

          <div>
            <p className="surtitre text-gris-600">Nos bureaux</p>
            <ul className="mt-s-3 space-y-s-3">
              {CONTACT.bureaux.map((b) => (
                <li key={b.ville}>
                  <span className="block font-bold">{b.ville}</span>
                  <span className="block text-gris-600">{b.adresse}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Support du vote */}
      <section id="probleme-vote" className="conteneur pb-s-20">
        <h2 className="font-display text-display-s">J’ai un problème pour voter</h2>
        <div className="mesure mt-s-6">
          <FaqListe questions={FAQ_SUPPORT} />
        </div>
        <p className="mt-s-6 text-petit text-gris-600">
          Toujours bloquée ?{' '}
          <a href={lienWhatsApp(MOTIFS[0].message)} className="font-bold text-rose-600 underline">
            Écris-nous sur WhatsApp
          </a>{' '}
          · Les règles complètes sont dans le{' '}
          <Link href="/reglement-des-votes" className="font-bold text-rose-600 underline">
            règlement des votes
          </Link>
          {donnees ? ` de l’édition ${donnees.edition.annee}` : ''}.
        </p>
      </section>
    </>
  );
}
