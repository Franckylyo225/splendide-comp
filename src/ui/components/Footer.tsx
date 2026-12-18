import Image from 'next/image';
import Link from 'next/link';
import { MessageCircle } from 'lucide-react';
import { CONTACT, lienWhatsApp } from '@/lib/contact';
import { IconeFacebook, IconeYoutube } from '@/ui/primitives/IconesReseaux';

const LEGALES = [
  { href: '/reglement-des-votes', libelle: 'Règlement des votes' },
  { href: '/conditions-participation', libelle: 'Conditions de participation' },
  { href: '/confidentialite', libelle: 'Politique de confidentialité' },
  { href: '/mentions-legales', libelle: 'Mentions légales' },
  { href: '/contact?motif=vote', libelle: 'J’ai un problème pour voter' },
];

const RESEAUX = [
  { href: 'https://www.facebook.com/', libelle: 'Facebook', Icone: IconeFacebook },
  { href: 'https://www.youtube.com/', libelle: 'YouTube', Icone: IconeYoutube },
] as const;

type Props = {
  /** Partenaires institutionnels de l'édition affichée. Vide → le bloc disparaît. */
  partenairesInstitutionnels?: { id: string; nom: string; logoUrl: string | null }[];
  annee?: number;
};

export function Footer({ partenairesInstitutionnels = [], annee }: Props) {
  const anneeAffichee = annee ?? new Date().getFullYear();

  return (
    <footer className="bg-nuit-900 text-gris-300">
      <div className="conteneur py-s-16">
        <div className="grid gap-s-12 md:grid-cols-4">
          {/* Identité */}
          <div>
            <Image
              src="/logos/splendide-logo-blanc.png"
              alt="Splendide Compétition"
              width={310}
              height={270}
              className="h-[136px] w-auto"
            />
            <p className="mt-s-5 max-w-[34ch]">{CONTACT.baseline}</p>
          </div>

          {/* Nous joindre */}
          <div>
            <h2 className="surtitre text-rose-300">Nous joindre</h2>
            <a
              href={lienWhatsApp()}
              className="mt-s-5 inline-flex min-h-[48px] items-center gap-s-2 rounded-pilule bg-wa px-s-6 font-bold text-noir"
            >
              <MessageCircle size={20} strokeWidth={2} aria-hidden="true" />
              WhatsApp
            </a>
            <ul className="mt-s-5 space-y-s-3">
              <li>
                <a href={`tel:${CONTACT.whatsapp.replace(/\s/g, '')}`} className="hover:text-white">
                  {CONTACT.whatsapp}
                </a>
              </li>
              <li>
                <a href={`tel:${CONTACT.second.replace(/\s/g, '')}`} className="hover:text-white">
                  {CONTACT.second}
                </a>
              </li>
            </ul>
          </div>

          {/* Bureaux */}
          <div>
            <h2 className="surtitre text-rose-300">Nos bureaux</h2>
            <ul className="mt-s-5 space-y-s-5">
              {CONTACT.bureaux.map((b) => (
                <li key={b.ville}>
                  <span className="block font-bold text-white">{b.ville}</span>
                  <span className="block">{b.adresse}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Informations */}
          <div>
            <h2 className="surtitre text-rose-300">Informations</h2>
            <ul className="mt-s-4">
              {LEGALES.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="inline-flex min-h-cible items-center hover:text-white"
                  >
                    {l.libelle}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Partenaires institutionnels : masqué si aucun n'est enregistré */}
        {partenairesInstitutionnels.length > 0 && (
          <section className="mt-s-12 border-t border-nuit-600 pt-s-10">
            <h2 className="surtitre text-gris-500">Partenaires institutionnels</h2>
            <ul className="mt-s-5 flex flex-wrap gap-s-4">
              {partenairesInstitutionnels.map((p) => (
                <li key={p.id}>
                  {p.logoUrl ? (
                    // Les logos fournis ont un fond blanc : sur le fond nuit,
                    // ils ont besoin de leur propre tuile.
                    <span className="flex min-h-[72px] min-w-[120px] items-center justify-center rounded-champ bg-white px-s-5 py-s-3">
                      <Image
                        src={p.logoUrl}
                        alt={p.nom}
                        width={200}
                        height={100}
                        sizes="160px"
                        className="max-h-12 w-auto max-w-[150px] object-contain"
                      />
                    </span>
                  ) : (
                    <span className="flex min-h-[64px] items-center rounded-champ border border-nuit-600 px-s-6 text-petit text-gris-300">
                      {p.nom}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Endossement et réseaux */}
        <div className="mt-s-12 flex flex-col gap-s-6 border-t border-nuit-600 pt-s-10 md:flex-row md:items-center md:justify-between">
          <a
            href={CONTACT.siteGouliCo}
            className="flex items-center gap-s-4 hover:text-white"
            rel="noreferrer"
          >
            <Image
              src="/logos/gouli-logo-blanc.png"
              alt=""
              width={130}
              height={130}
              className="h-[42px] w-auto"
            />
            <span>
              {CONTACT.endossement} · goulico.ci
            </span>
          </a>

          <ul className="flex gap-s-3">
            {RESEAUX.map(({ href, libelle, Icone }) => (
              <li key={libelle}>
                <a
                  href={href}
                  aria-label={libelle}
                  rel="noreferrer"
                  className="flex h-11 w-11 items-center justify-center rounded-pilule border border-nuit-600 text-gris-300 transition-colors duration-normale hover:border-white hover:text-white"
                >
                  <Icone className="h-5 w-5" />
                </a>
              </li>
            ))}
            <li>
              <a
                href={lienWhatsApp()}
                aria-label="WhatsApp"
                className="flex h-11 w-11 items-center justify-center rounded-pilule border border-nuit-600 text-gris-300 transition-colors duration-normale hover:border-white hover:text-white"
              >
                <MessageCircle size={20} strokeWidth={2} aria-hidden="true" />
              </a>
            </li>
          </ul>
        </div>

        {/* L'espace jury a disparu : les jurés transmettent leurs notes à
            l'équipe, qui les saisit. Un lien vers une page 404 dans le pied de
            page de toutes les pages du site est pire qu'un lien absent. */}
        <div className="mt-s-8 flex flex-col gap-s-2 text-petit text-gris-500 md:flex-row md:items-center md:justify-between">
          <p>© {anneeAffichee} Splendide Compétition · ENTREPRISE GOULI-CO</p>
          {/* Signature de l'agence. Le lien porte la phrase entière et non le
              seul sigle : trois caractères ne font pas une cible de 44 px. */}
          <a
            href="https://nwc-agency.com"
            rel="noreferrer"
            className="inline-flex min-h-cible items-center self-start underline transition-colors duration-normale hover:text-white md:self-auto"
          >
            Développé par NWC
          </a>
        </div>
      </div>
    </footer>
  );
}
