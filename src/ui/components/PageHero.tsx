import Image from 'next/image';
import Link from 'next/link';
import clsx from 'clsx';
import { Camera } from 'lucide-react';
import { env } from '@/lib/env';

/** Bandeau photo des pages secondaires.
 *
 *  Même structure partout : une photo pleine largeur, un voile qui descend
 *  vers le bleu nuit, le fil d'Ariane, une pilule rose, un titre en Anton dont
 *  la dernière ligne passe en rose, un sous-titre, et au besoin un ou deux
 *  appels à l'action. Référence : artboard « PageHero » du canevas de design.
 *
 *  Tant qu'aucune photo n'est fournie, le fond hachuré tient la place aux
 *  dimensions définitives, et une étiquette rappelle la photo attendue — en
 *  développement seulement : elle ne doit jamais atteindre le public. */

export type ActionHero = {
  libelle: string;
  href: string;
  /** `wa` pour le vert WhatsApp, `rose` sinon. */
  ton?: 'rose' | 'wa';
};

type Props = {
  surtitre: string;
  titre: string;
  /** Dernière ligne du titre, en rose. */
  accent?: string;
  sousTitre: string;
  /** Segments après « Accueil ». Le dernier n'est pas un lien. */
  filAriane: { libelle: string; href?: string }[];
  photoUrl?: string | null;
  /** Description de la photo à fournir, affichée en développement. */
  photoAttendue?: string;
  hauteur?: 'haute' | 'moyenne';
  action?: ActionHero;
  actionSecondaire?: { libelle: string; href: string };
};

function LienAction({ libelle, href, ton = 'rose' }: ActionHero) {
  const classes = clsx(
    'inline-flex min-h-vote items-center gap-s-2 rounded-pilule px-s-7 font-bold',
    ton === 'wa' ? 'bg-wa text-noir' : 'bg-rose-500 text-white hover:bg-rose-600',
  );
  return href.startsWith('http') || href.startsWith('#') ? (
    <a href={href} data-cta className={classes} rel={href.startsWith('http') ? 'noreferrer' : undefined}>
      {libelle}
    </a>
  ) : (
    <Link href={href} data-cta className={classes}>
      {libelle}
    </Link>
  );
}

export function PageHero({
  surtitre,
  titre,
  accent,
  sousTitre,
  filAriane,
  photoUrl,
  photoAttendue,
  hauteur = 'haute',
  action,
  actionSecondaire,
}: Props) {
  return (
    <section
      className={clsx(
        'relative flex items-end overflow-hidden bg-nuit-900 text-white',
        hauteur === 'haute' ? 'min-h-[420px] md:min-h-[560px]' : 'min-h-[360px] md:min-h-[440px]',
      )}
    >
      {photoUrl ? (
        <Image
          src={photoUrl}
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[repeating-linear-gradient(135deg,var(--nuit-700)_0_16px,var(--nuit-800)_16px_32px)]"
        />
      )}

      {/* Le voile garantit la lisibilité du texte quelle que soit la photo.
          Il est dense dès la moitié de la hauteur, là où commence le titre :
          c'est l'accent rose-300 qui commande, et non le blanc. À 86 % de
          couverture il tient 3,3:1 même sur une photo entièrement blanche ;
          en deçà il tombait à 2,4:1, sous le minimum du grand texte. Le haut
          reste clair, pour que la photo existe. */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(11,26,34,0.25) 0%, rgba(11,26,34,0.55) 30%, rgba(11,26,34,0.86) 55%, rgba(11,26,34,0.95) 100%)',
        }}
      />

      {!photoUrl && photoAttendue && env.NODE_ENV !== 'production' && (
        // Repère de recette : réservé au grand écran, où il tient dans la
        // marge, et absent de la production.
        <p className="absolute right-s-4 top-s-4 z-10 hidden max-w-[420px] gap-s-2 rounded-champ bg-white/15 p-s-3 text-petit text-gris-200 md:flex">
          <Camera size={18} strokeWidth={2} aria-hidden="true" className="mt-[2px] shrink-0" />
          <span>
            <strong>Photo pleine largeur</strong> · {photoAttendue}
          </span>
        </p>
      )}

      <div className="conteneur relative z-[1] flex flex-col gap-s-5 pb-s-12 pt-s-20 md:pb-s-16 md:pt-[160px]">
        <nav aria-label="Fil d’Ariane" className="flex flex-wrap gap-s-2 text-petit text-gris-300">
          <Link href="/" className="text-gris-300 underline-offset-4 hover:underline">
            Accueil
          </Link>
          {filAriane.map((segment, i) => (
            <span key={segment.libelle} className="flex gap-s-2">
              <span aria-hidden="true">/</span>
              {segment.href && i < filAriane.length - 1 ? (
                <Link href={segment.href} className="text-gris-300 underline-offset-4 hover:underline">
                  {segment.libelle}
                </Link>
              ) : (
                <span>{segment.libelle}</span>
              )}
            </span>
          ))}
        </nav>

        <p className="self-start rounded-pilule bg-rose-500 px-s-4 py-s-1">
          <span className="surtitre">{surtitre}</span>
        </p>

        {/* 80 px sur grand écran, comme l'artboard ; le titre de l'accueil
            reste plus grand, c'est volontaire. */}
        <h1 className="max-w-[980px] text-balance font-display text-[clamp(38px,5.6vw,80px)] leading-[0.98]">
          {titre}
          {accent && (
            <>
              <br />
              <span className="text-rose-300">{accent}</span>
            </>
          )}
        </h1>

        <p className="mesure text-corps-l text-gris-200 md:text-[20px]">{sousTitre}</p>

        {(action || actionSecondaire) && (
          <div className="flex flex-wrap gap-s-3 pt-s-1">
            {action && <LienAction {...action} />}
            {actionSecondaire && (
              <a
                href={actionSecondaire.href}
                className="inline-flex min-h-vote items-center rounded-pilule border-2 border-white px-s-6 font-bold text-white"
              >
                {actionSecondaire.libelle}
              </a>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
