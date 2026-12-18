import type { CSSProperties } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Heart } from 'lucide-react';
import { dateHeure } from '@/lib/format/date';
import type { TextePhase } from '@/modules/edition/accueil';
import { TOUR_BANDEAU, type VueBandeau } from '@/modules/edition/bandeau';
import { Countdown } from './Countdown';

type Props = {
  texte: TextePhase;
  actionHref: string;
  /** Vrai en phase votes ouverts : le bouton porte le cœur. */
  avecCoeur?: boolean;
  actionSecondaire?: { libelle: string; href: string };
  fermeture?: string | null;
  /** Les vues du diaporama. Vide : le bandeau garde son fond nuit. */
  vues?: VueBandeau[];
};

/** Bandeau principal de l'accueil.
 *
 *  Le titre, le sur-titre et l'action viennent entièrement de `contenus`
 *  (type `texte_phase`) : changer de phase en back-office change le bandeau,
 *  sans déploiement (brief §4).
 *
 *  Derrière ce texte, quatre photos de commerçantes se relaient en fondu,
 *  chacune avec sa phrase. Le diaporama est **entièrement en CSS** : voir
 *  `globals.css`, section « Bandeau d'accueil ». Aucun script, donc rien à
 *  hydrater et rien au budget de l'accueil.
 *
 *  Le voile qui couvre les photos est plus dense du côté du texte, pour que
 *  le contraste du titre ne dépende jamais de la photo affichée.
 */
export function PhaseHero({
  texte,
  actionHref,
  avecCoeur,
  actionSecondaire,
  fermeture,
  vues = [],
}: Props) {
  /** Les deux réglages du cycle, lus par les keyframes. */
  const cycle = {
    '--bandeau-n': vues.length,
    '--bandeau-tour': `${TOUR_BANDEAU}s`,
  } as CSSProperties;

  /** Rang de la vue : il décale son animation dans le cycle. */
  const rang = (i: number) => ({ '--i': i }) as CSSProperties;

  return (
    <section className="relative isolate overflow-hidden bg-nuit-950 text-white" style={cycle}>
      {/* Les photos, en fond de toute la section.
       *
       *  Une bande photo posée en tête se lisait comme une pièce rapportée :
       *  deux blocs cousus, pas un bandeau. La photo couvre donc maintenant
       *  toute la hauteur, à toutes les largeurs, et c'est le **voile** qui
       *  fait le travail — clair en haut, où la commerçante se voit, dense
       *  plus bas, où le texte commence. Le passage de l'un à l'autre est un
       *  dégradé : il n'y a plus de bord à voir.
       *
       *  Le texte, lui, est repoussé sous la zone claire par un rembourrage
       *  haut : il ne se pose jamais sur le visage.
       *
       *  La hauteur de la zone photo n'est pas une coquetterie. `object-cover`
       *  met l'image à la plus grande des deux échelles : sur un conteneur de
       *  908 px de haut, une photo 16/9 est agrandie par sa hauteur et il n'en
       *  reste qu'une tranche verticale de 22 % de large — la commerçante
       *  sort du cadre. À 440 px, on en voit 46 %, et elle tient dedans.
       *  Mesuré. Le voile atteint l'opacité pleine au bas de cette zone, et
       *  le fond de la section est de la même couleur : il n'y a donc aucun
       *  bord, seulement une photo qui s'éteint.
       *
       *  Seule la première photo porte une description : les trois autres
       *  illustrent la même idée et n'ajouteraient que du bruit à la lecture
       *  vocale. Ce que le bandeau dit est dans le titre et dans les quatre
       *  phrases, qui sont du vrai texte. */}
      {vues.length > 0 && (
        <div className="absolute inset-x-0 top-0 h-[400px] overflow-hidden xs:h-[480px] sm:h-[560px] md:inset-0 md:h-auto">
          {vues.map((vue, i) => (
            <div key={vue.src} className="bandeau-vue absolute inset-0" style={rang(i)}>
              <Image
                src={vue.src}
                alt={vue.alt}
                fill
                priority={i === 0}
                sizes="100vw"
                className="bandeau-zoom object-cover"
                style={{ ...rang(i), objectPosition: vue.cadrage }}
              />
            </div>
          ))}

          {/* Halo rose des supports d'ENTREPRISE GOULI-CO, posé côté photo.
              Il passe **sous** le voile : au-dessus, il survivait là où le
              voile devient opaque et traçait une ligne claire en travers du
              titre, au bas exact de la zone photo. */}
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background: [
                'radial-gradient(58% 78% at 86% 62%, rgba(230,0,126,0.26) 0%, rgba(230,0,126,0) 72%)',
                'radial-gradient(34% 42% at 96% 8%, rgba(255,77,166,0.16) 0%, rgba(255,77,166,0) 70%)',
              ].join(', '),
            }}
          />

          {/* Voile sombre : c'est lui qui porte le contraste du texte.
              Débordement d'un pixel : à certaines hauteurs d'écran, l'arrondi
              laissait passer la dernière ligne de la photo sous le voile, en
              clair, comme un filet lumineux au bas de la bande.

              Le cadre, lui, coupe ce qui dépasse : le zoom lent agrandit la
              photo au-delà de ses bords, et sans `overflow-hidden` ce
              débordement passait **sous** le voile, qui s'arrête au cadre. Il
              traçait un filet vif en travers du titre, au bas de la zone
              photo — invisible à l'œil sur une capture réduite, mesuré à
              1,5:1 de contraste. */}
          <div aria-hidden="true" className="bandeau-voile absolute -inset-px" />
        </div>
      )}

      <div className="conteneur relative flex flex-col justify-center pb-s-10 pt-[248px] xs:pt-[310px] sm:pt-[380px] md:min-h-[660px] md:py-s-20 lg:min-h-[720px]">
        <div className="md:max-w-[62%] lg:max-w-[56%]">
          <p className="inline-flex items-center gap-s-2 rounded-pilule bg-rose-500 px-s-3 py-s-1 md:px-s-4 md:py-s-2">
            <span aria-hidden="true" className="h-2 w-2 rounded-pilule bg-white" />
            <span className="surtitre text-[11px] leading-tight md:text-petit">
              {texte.surtitre}
            </span>
          </p>

          <h1 className="mt-s-5 font-display text-display-xl drop-shadow-[0_2px_12px_rgba(7,18,24,0.6)] md:mt-s-6">
            {texte.ligne1}
            <br />
            {texte.ligne2}
            <br />
            {/* Le rose signature n'a pas assez de contraste pour du texte sur
                fond nuit : l'accent utilise rose-300 (brief §10.1). */}
            <span className="text-rose-300">{texte.accent}</span>
          </h1>

          {/* Les quatre phrases. Elles se superposent dans une même cellule de
              grille : la hauteur est celle de la plus longue, donc rien ne
              saute quand elles se relaient. */}
          {vues.length > 0 && (
            <ul className="mt-s-5 grid border-l-4 border-rose-500 pl-s-5 md:mt-s-6">
              {vues.map((vue, i) => (
                <li
                  key={vue.src}
                  className="bandeau-vue col-start-1 row-start-1 text-corps-l font-bold leading-snug text-white md:text-[21px]"
                  style={rang(i)}
                >
                  {vue.phrase}
                </li>
              ))}
            </ul>
          )}

          <p className="mesure mt-s-4 text-corps-l text-gris-300 md:mt-s-6">{texte.sous_titre}</p>

          <div className="mt-s-6 flex flex-wrap gap-s-4 md:mt-s-8">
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
                className="bg-nuit-950/30 hover:bg-nuit-950/50 inline-flex min-h-vote items-center rounded-pilule border-2 border-white/60 px-s-8 font-bold backdrop-blur-sm transition-colors duration-normale hover:border-white"
              >
                {actionSecondaire.libelle}
              </Link>
            )}
          </div>

          {fermeture && (
            <div className="mt-s-8 md:mt-s-10">
              <div className="flex flex-wrap items-center gap-s-5">
                <p className="surtitre text-rose-300">Clôture dans</p>
                <Countdown echeance={fermeture} />
              </div>
              {/* La date en toutes lettres : elle reste lisible même sans
                  JavaScript, quand le compte à rebours ne s'affiche pas. */}
              <p className="mt-s-3 text-petit text-gris-300">
                Clôture le {dateHeure(new Date(fermeture))}, heure d’Abidjan.
              </p>
            </div>
          )}

          {/* Repères du diaporama : quatre jauges qui se remplissent au rythme
              des vues. Décoratifs — rien ne s'y clique, et les phrases sont
              déjà toutes dans le document. */}
          {vues.length > 1 && (
            <div aria-hidden="true" className="bandeau-jauges mt-s-6 flex gap-s-3 md:mt-s-10">
              {vues.map((vue, i) => (
                <span
                  key={vue.src}
                  className="h-1 w-s-12 overflow-hidden rounded-pilule bg-white/30"
                >
                  <span
                    className="bandeau-jauge block h-full w-full rounded-pilule bg-rose-300"
                    style={rang(i)}
                  />
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
