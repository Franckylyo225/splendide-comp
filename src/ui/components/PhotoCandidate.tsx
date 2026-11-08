import Image from 'next/image';
import clsx from 'clsx';

type Props = {
  photoUrl: string | null;
  alt: string;
  numero: number;
  /** L'image du bandeau de la fiche est le LCP : elle ne doit jamais être différée. */
  prioritaire?: boolean;
  className?: string;
  tailles?: string;
  /** Emplacement hachuré sombre, pour les bandeaux sur fond nuit. */
  sombre?: boolean;
};

/** Portrait 4:5 d'une candidate.
 *  Tant qu'aucune photo n'est fournie, on affiche l'emplacement hachuré des
 *  maquettes avec le numéro de la finaliste : il garde les dimensions exactes,
 *  donc la mise en page ne bougera pas quand les vraies photos arriveront. */
export function PhotoCandidate({
  photoUrl,
  alt,
  numero,
  prioritaire,
  className,
  tailles,
  sombre,
}: Props) {
  if (photoUrl) {
    return (
      <Image
        src={photoUrl}
        alt={alt}
        width={1080}
        height={1350}
        sizes={tailles ?? '(max-width: 768px) 100vw, 480px'}
        priority={prioritaire}
        fetchPriority={prioritaire ? 'high' : 'auto'}
        className={clsx('h-full w-full object-cover', className)}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={`Photo à venir — finaliste ${String(numero).padStart(2, '0')}`}
      className={clsx(
        'flex h-full w-full items-center justify-center',
        sombre
          ? 'bg-nuit-800 bg-[repeating-linear-gradient(135deg,var(--nuit-800)_0_12px,var(--nuit-700)_12px_24px)]'
          : 'bg-rose-50 bg-[repeating-linear-gradient(135deg,var(--rose-50)_0_12px,#F9D7E8_12px_24px)]',
        className,
      )}
    >
      <span
        className={clsx(
          'font-display text-display-l opacity-60',
          sombre ? 'text-rose-500' : 'text-rose-300',
        )}
      >
        {String(numero).padStart(2, '0')}
      </span>
    </div>
  );
}
