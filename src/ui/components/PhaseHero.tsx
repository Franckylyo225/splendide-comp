import Image from 'next/image';
import Link from 'next/link';
import { Heart } from 'lucide-react';
import { dateHeure } from '@/lib/format/date';
import type { TextePhase } from '@/modules/edition/accueil';
import { Countdown } from './Countdown';

type Props = {
  texte: TextePhase;
  actionHref: string;
  /** Vrai en phase votes ouverts : le bouton porte le cœur. */
  avecCoeur?: boolean;
  actionSecondaire?: { libelle: string; href: string };
  fermeture?: string | null;
  /** Portrait détouré posé à droite du bandeau. */
  photo?: { src: string; alt: string } | null;
};

/** Bandeau principal de l'accueil.
 *
 *  Son contenu vient entièrement de `contenus` (type `texte_phase`) : changer
 *  de phase en back-office change le bandeau, sans déploiement (brief §4).
 *
 *  Le fond reprend le halo rose des supports de Gouli & Co, posé sur le bleu
 *  nuit du site : le dégradé reste sombre à gauche, là où se trouve le texte,
 *  pour que le contraste du titre ne dépende pas de l'image. */
export function PhaseHero({
  texte,
  actionHref,
  avecCoeur,
  actionSecondaire,
  fermeture,
  photo,
}: Props) {
  return (
    <section className="relative overflow-hidden bg-nuit-900 text-white">
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background: [
            'radial-gradient(70% 90% at 78% 55%, rgba(230,0,126,0.55) 0%, rgba(230,0,126,0) 72%)',
            'radial-gradient(38% 46% at 92% 10%, rgba(255,77,166,0.30) 0%, rgba(255,77,166,0) 70%)',
            'radial-gradient(45% 55% at 62% 100%, rgba(158,0,85,0.45) 0%, rgba(158,0,85,0) 70%)',
          ].join(', '),
        }}
      />

      {/* Le portrait est posé au ras du bas, comme sur l'affiche. */}
      {photo && (
        <div className="pointer-events-none absolute bottom-0 right-0 hidden h-[64%] select-none md:block lg:right-[4%] lg:h-[86%]">
          <Image
            src={photo.src}
            alt={photo.alt}
            width={452}
            height={782}
            priority
            sizes="(min-width: 1024px) 420px, 340px"
            className="h-full w-auto object-contain object-bottom"
          />
        </div>
      )}

      <div className="conteneur relative py-s-12 md:py-s-20">
        <div className="md:max-w-[58%]">
          <p className="inline-flex items-center gap-s-2 rounded-pilule bg-rose-500 px-s-4 py-s-2">
            <span aria-hidden="true" className="h-2 w-2 rounded-pilule bg-white" />
            <span className="surtitre">{texte.surtitre}</span>
          </p>

          <h1 className="mt-s-6 font-display text-display-xl">
            {texte.ligne1}
            <br />
            {texte.ligne2}
            <br />
            {/* Le rose signature n'a pas assez de contraste pour du texte sur
                fond nuit : l'accent utilise rose-300 (brief §10.1). */}
            <span className="text-rose-300">{texte.accent}</span>
          </h1>

          <p className="mesure mt-s-6 text-corps-l text-gris-300">{texte.sous_titre}</p>

          <div className="mt-s-8 flex flex-wrap gap-s-4">
            <Link
              href={actionHref}
              data-cta
              className="inline-flex min-h-vote items-center gap-s-3 rounded-pilule bg-rose-500 px-s-8 font-bold uppercase tracking-wide text-white transition-colors duration-normale hover:bg-rose-600"
            >
              {avecCoeur && <Heart size={22} strokeWidth={2} aria-hidden="true" />}
              {texte.action}
            </Link>

            {actionSecondaire && (
              <Link
                href={actionSecondaire.href}
                className="inline-flex min-h-vote items-center rounded-pilule border-2 border-white/40 px-s-8 font-bold transition-colors duration-normale hover:border-white"
              >
                {actionSecondaire.libelle}
              </Link>
            )}
          </div>

          {fermeture && (
            <div className="mt-s-10">
              <div className="flex flex-wrap items-center gap-s-5">
                <p className="surtitre text-rose-300">Clôture dans</p>
                <Countdown echeance={fermeture} />
              </div>
              {/* La date en toutes lettres : elle reste lisible même sans
                  JavaScript, quand le compte à rebours ne s'affiche pas. */}
              <p className="mt-s-3 text-petit text-gris-400">
                Clôture le {dateHeure(new Date(fermeture))}, heure d’Abidjan.
              </p>

              <p className="mt-s-8 inline-flex items-baseline gap-s-3 rounded-bloc bg-white px-s-5 py-s-4 text-noir">
                <span className="font-display text-display-s text-rose-600">100 %</span>
                <span>
                  gratuit.
                  <span className="block text-petit text-gris-600">
                    1 vote par catégorie et par jour.
                  </span>
                </span>
              </p>
            </div>
          )}
        </div>

        {/* Sur mobile, le portrait passe sous le texte plutôt que derrière. */}
        {photo && (
          <div className="mt-s-10 flex justify-center md:hidden">
            <Image
              src={photo.src}
              alt={photo.alt}
              width={452}
              height={782}
              sizes="260px"
              className="h-[260px] w-auto object-contain"
            />
          </div>
        )}
      </div>
    </section>
  );
}
