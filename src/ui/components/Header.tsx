import Image from 'next/image';
import Link from 'next/link';
import clsx from 'clsx';
import { Heart, MessageCircle, Menu } from 'lucide-react';
import { CONTACT, lienWhatsApp } from '@/lib/contact';
import { LienBouton } from '@/ui/primitives/Button';
import { MenuMobile } from './MenuMobile';

export type EntreeActive = 'accueil' | 'concept' | 'edition' | 'palmares' | 'partenaire' | 'autre';

type Props = {
  active?: EntreeActive;
  /** Vrai uniquement en phase `votes_ouverts` (brief §4). */
  showVote?: boolean;
  variant?: 'clair' | 'sombre';
  anneeEdition?: number;
};

const SECONDAIRES = [
  { href: '/actualites', libelle: 'Médias & actualités' },
  { href: '/archives', libelle: 'Archives' },
  { href: '/contact', libelle: 'Contact' },
];

/** En-tête du site public.
 *  Le menu mobile est un `<details>` : il s'ouvre et se ferme sans JavaScript,
 *  ce qui tient la règle « le site reste utilisable script désactivé » et évite
 *  d'alourdir le lot de la fiche candidate. */
export function Header({
  active = 'autre',
  showVote = false,
  variant = 'clair',
  anneeEdition,
}: Props) {
  const sombre = variant === 'sombre';

  const principales: { href: string; libelle: string; cle: EntreeActive }[] = [
    // Le logo ramène déjà à l'accueil, mais c'est une convention de métier :
    // beaucoup de visiteurs cherchent le mot dans le menu, et sur le menu
    // mobile dépliant le logo n'est plus visible du tout.
    { href: '/', libelle: 'Accueil', cle: 'accueil' },
    { href: '/le-concept', libelle: 'Le concept', cle: 'concept' },
    ...(anneeEdition
      ? [
          {
            href: `/edition/${anneeEdition}`,
            libelle: `Édition ${anneeEdition}`,
            cle: 'edition' as const,
          },
        ]
      : []),
    { href: '/palmares', libelle: 'Palmarès', cle: 'palmares' },
    { href: '/devenir-partenaire', libelle: 'Devenir partenaire', cle: 'partenaire' },
  ];

  const lienPrincipal = (cle: EntreeActive) =>
    clsx(
      'inline-flex min-h-cible items-center font-bold transition-colors duration-normale',
      active === cle
        ? sombre
          ? 'text-rose-300 underline decoration-2 underline-offset-8'
          : 'text-rose-600 underline decoration-[3px] underline-offset-8'
        : sombre
          ? 'text-white hover:text-rose-300'
          : 'text-noir hover:text-rose-600',
    );

  return (
    <header className={clsx('w-full', sombre ? 'bg-nuit-900' : 'bg-white')}>
      {/* Barre utilitaire : ordinateur seulement */}
      <div className={clsx('hidden md:block', sombre ? 'bg-nuit-950' : 'bg-gris-50')}>
        <div className="conteneur flex h-9 items-center justify-end gap-s-6 text-petit">
          {SECONDAIRES.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={clsx(
                'transition-colors duration-normale',
                sombre ? 'text-gris-400 hover:text-white' : 'text-gris-600 hover:text-noir',
              )}
            >
              {l.libelle}
            </Link>
          ))}
          <a
            href={lienWhatsApp()}
            className={clsx(
              'inline-flex items-center gap-s-2 font-bold',
              sombre ? 'text-white' : 'text-noir',
            )}
          >
            <MessageCircle size={16} strokeWidth={2} aria-hidden="true" />
            {CONTACT.whatsapp}
          </a>
        </div>
      </div>

      {/* Barre principale */}
      <div className="conteneur flex h-16 items-center justify-between gap-s-4 md:h-20">
        <Link href="/" aria-label="Splendide Compétition, accueil" className="shrink-0">
          <Image
            src={sombre ? '/logos/splendide-wordmark-blanc.png' : '/logos/splendide-wordmark.png'}
            alt="Splendide Compétition"
            width={240}
            height={88}
            priority
            className="h-[34px] w-auto md:h-11"
          />
        </Link>

        <nav aria-label="Navigation principale" className="hidden md:block">
          <ul className="flex items-center gap-s-7">
            {principales.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className={lienPrincipal(l.cle)}>
                  {l.libelle}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-s-3">
          {showVote && (
            <LienBouton href="/finalistes" taille="compact" className="md:min-h-[48px] md:px-s-6">
              <Heart size={20} strokeWidth={2} aria-hidden="true" />
              Voter
            </LienBouton>
          )}

          {/* Menu mobile sans JavaScript */}
          <MenuMobile className="group relative md:hidden">
            <summary
              className="min-w-cible flex min-h-cible cursor-pointer list-none items-center justify-center rounded-champ"
              aria-label="Ouvrir le menu"
            >
              <Menu
                size={28}
                strokeWidth={2}
                aria-hidden="true"
                className={sombre ? 'text-white' : 'text-noir'}
              />
            </summary>
            <nav
              aria-label="Menu"
              className="absolute right-0 top-full z-50 mt-s-2 w-[min(88vw,320px)] rounded-bloc border-2 border-gris-200 bg-white p-s-2 shadow-modale"
            >
              <ul>
                {showVote && (
                  <li>
                    <Link
                      href="/finalistes"
                      className="flex min-h-cible-candidate items-center rounded-champ px-s-4 font-bold text-rose-600"
                    >
                      Voter
                    </Link>
                  </li>
                )}
                {principales.map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      className="flex min-h-cible-candidate items-center rounded-champ px-s-4 font-bold text-noir"
                    >
                      {l.libelle}
                    </Link>
                  </li>
                ))}
                <li aria-hidden="true" className="my-s-2 border-t border-gris-200" />
                {SECONDAIRES.map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      className="flex min-h-cible items-center rounded-champ px-s-4 text-gris-600"
                    >
                      {l.libelle}
                    </Link>
                  </li>
                ))}
                <li>
                  <a
                    href={lienWhatsApp()}
                    className="flex min-h-cible items-center gap-s-2 rounded-champ px-s-4 font-bold text-noir"
                  >
                    <MessageCircle size={16} strokeWidth={2} aria-hidden="true" />
                    {CONTACT.whatsapp}
                  </a>
                </li>
              </ul>
            </nav>
          </MenuMobile>
        </div>
      </div>
    </header>
  );
}
