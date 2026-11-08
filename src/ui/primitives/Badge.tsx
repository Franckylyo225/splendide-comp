import clsx from 'clsx';
import { MapPin, Store } from 'lucide-react';

type Props = { children: React.ReactNode; surSombre?: boolean; className?: string };

/** Badge de catégorie : plein, c'est le repère principal d'une candidate. */
export function BadgeCategorie({ children, surSombre, className }: Props) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-s-2 rounded-pilule px-s-3 py-s-1 text-petit font-bold',
        surSombre ? 'bg-rose-500 text-white' : 'bg-rose-50 text-rose-700',
        className,
      )}
    >
      <Store size={14} strokeWidth={2} aria-hidden="true" />
      {children}
    </span>
  );
}

/** Badge de zone : contour, secondaire. */
export function BadgeZone({ children, surSombre, className }: Props) {
  return (
    <span
      className={clsx(
        'inline-flex max-w-full items-center gap-s-2 rounded-pilule border px-s-3 py-s-1 text-petit',
        surSombre ? 'border-white/60 text-white' : 'border-gris-400 text-encre2',
        className,
      )}
    >
      <MapPin size={14} strokeWidth={2} aria-hidden="true" className="shrink-0" />
      {/* Les noms de zone réels sont longs : « Abidjan et communes
          périphériques ». Dans une carte étroite, on tronque plutôt que de
          casser la mise en page sur trois lignes. */}
      <span className="truncate">{children}</span>
    </span>
  );
}

/** Pastille d'état, utilisée par les fiches et le back-office. */
export function BadgeEtat({
  ton = 'neutre',
  children,
}: {
  ton?: 'neutre' | 'succes' | 'avert' | 'alerte';
  children: React.ReactNode;
}) {
  const tons = {
    neutre: 'bg-gris-100 text-encre2',
    succes: 'bg-succes-50 text-succes-900',
    avert: 'bg-avert-50 text-avert-900',
    alerte: 'bg-alerte-50 text-alerte-900',
  } as const;
  return (
    <span className={clsx('inline-flex items-center rounded-pilule px-s-3 py-s-1 text-petit font-bold', tons[ton])}>
      {children}
    </span>
  );
}
