import Link from 'next/link';
import clsx from 'clsx';

/** Bouton et lien-bouton du design system (design/docs/COMPONENTS.md).
 *  Toujours une pilule, toujours au moins 44 px de haut, toujours un vrai
 *  `<button>` ou un vrai `<a>` : jamais un `<div>` cliquable. */
export type VarianteBouton =
  | 'primaire'
  | 'secondaire'
  | 'sombre'
  | 'whatsapp'
  | 'danger'
  | 'fantome-sur-sombre';

export type TailleBouton = 'compact' | 'normal' | 'vote';

const VARIANTES: Record<VarianteBouton, string> = {
  primaire: 'bg-rose-500 text-white hover:bg-rose-600',
  secondaire: 'border-2 border-noir text-noir hover:bg-noir hover:text-white',
  sombre: 'bg-nuit-900 text-white hover:bg-nuit-800',
  whatsapp: 'bg-wa text-noir hover:brightness-95',
  danger: 'border-2 border-alerte text-alerte hover:bg-alerte hover:text-white',
  'fantome-sur-sombre': 'border-2 border-white/40 text-white hover:border-white',
};

const TAILLES: Record<TailleBouton, string> = {
  compact: 'min-h-[44px] px-s-5 text-petit',
  normal: 'min-h-[48px] px-s-6 text-corps-m',
  vote: 'min-h-vote px-s-8 text-corps-l md:min-h-[60px]',
};

const BASE =
  'inline-flex items-center justify-center gap-s-2 rounded-pilule font-bold uppercase ' +
  'tracking-wide transition-colors duration-normale disabled:cursor-not-allowed ' +
  'disabled:bg-gris-200 disabled:text-gris-600 disabled:border-gris-200';

type Commun = {
  variante?: VarianteBouton;
  taille?: TailleBouton;
  className?: string;
  children: React.ReactNode;
};

export function Bouton({
  variante = 'primaire',
  taille = 'normal',
  className,
  children,
  ...reste
}: Commun & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button className={clsx(BASE, VARIANTES[variante], TAILLES[taille], className)} {...reste}>
      {children}
    </button>
  );
}

export function LienBouton({
  variante = 'primaire',
  taille = 'normal',
  className,
  children,
  href,
  ...reste
}: Commun & { href: string } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>) {
  const classes = clsx(BASE, VARIANTES[variante], TAILLES[taille], className);
  const externe = href.startsWith('http') || href.startsWith('tel:');
  if (externe) {
    return (
      <a href={href} className={classes} {...reste}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={classes} {...reste}>
      {children}
    </Link>
  );
}
