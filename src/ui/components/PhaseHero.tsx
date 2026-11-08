import Link from 'next/link';
import clsx from 'clsx';
import { Heart } from 'lucide-react';
import { dateHeure } from '@/lib/format/date';
import type { CarteFinaliste } from '@/modules/candidates/requetes';
import type { TextePhase } from '@/modules/edition/accueil';
import { BadgeCategorie } from '@/ui/primitives/Badge';
import { Countdown } from './Countdown';
import { PhotoCandidate } from './PhotoCandidate';

type Props = {
  texte: TextePhase;
  actionHref: string;
  /** Vrai en phase votes ouverts : le bouton porte le cœur. */
  avecCoeur?: boolean;
  actionSecondaire?: { libelle: string; href: string };
  fermeture?: string | null;
  vedettes?: CarteFinaliste[];
};

/** Bandeau principal de l'accueil.
 *  Son contenu vient entièrement de `contenus` (type `texte_phase`) : changer
 *  de phase en back-office change le bandeau, sans déploiement. */
export function PhaseHero({
  texte,
  actionHref,
  avecCoeur,
  actionSecondaire,
  fermeture,
  vedettes = [],
}: Props) {
  return (
    <section className="bg-nuit-900 py-s-12 text-white md:py-s-20">
      <div className="conteneur grid gap-s-12 md:grid-cols-12 md:items-center">
        <div className="md:col-span-7">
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
            </div>
          )}
        </div>

        {vedettes.length > 0 && (
          <div className="grid grid-cols-2 gap-s-4 md:col-span-5" aria-hidden="true">
            {vedettes.slice(0, 2).map((v, i) => (
              <div key={v.slug} className={clsx(i === 1 && 'mt-s-10')}>
                <div className="aspect-[4/5] overflow-hidden rounded-bloc">
                  <PhotoCandidate
                    photoUrl={v.photoUrl}
                    alt=""
                    numero={v.numero}
                    sombre
                    tailles="(max-width: 768px) 45vw, 240px"
                  />
                </div>
                <div className="mt-s-3 flex flex-wrap items-center justify-between gap-s-2">
                  <span className="font-bold">
                    {v.prenom} {v.nom}
                  </span>
                  <BadgeCategorie surSombre>{v.categorie.nom}</BadgeCategorie>
                </div>
              </div>
            ))}

            <div className="col-span-2 rounded-bloc bg-white p-s-5 text-noir">
              <p className="font-display text-display-s text-rose-600">100 %</p>
              <p className="mt-s-1">gratuit. Vérifié par un code WhatsApp.</p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
