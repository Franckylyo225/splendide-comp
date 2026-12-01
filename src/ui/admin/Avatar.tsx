import Image from 'next/image';
import clsx from 'clsx';

/** Photo d'un compte du back-office, ou ses initiales à défaut.
 *
 *  `unoptimized` : ces images sont déjà petites, servies par notre propre
 *  route, et le back-office n'a pas d'enjeu de bande passante. Les passer à
 *  l'optimiseur ne gagnerait rien et ajouterait un aller-retour. */
export function Avatar({
  photoUrl,
  nom,
  taille = 48,
  className,
}: {
  photoUrl: string | null;
  nom: string;
  taille?: number;
  className?: string;
}) {
  const initiales = nom
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((mot) => mot[0]?.toUpperCase() ?? '')
    .join('');

  const classes = clsx(
    'shrink-0 overflow-hidden rounded-pilule bg-nuit-700 object-cover',
    className,
  );

  if (photoUrl) {
    return (
      <Image
        src={photoUrl}
        alt={`Photo de ${nom}`}
        width={taille}
        height={taille}
        unoptimized
        className={classes}
        style={{ width: taille, height: taille }}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={clsx(classes, 'inline-flex items-center justify-center font-bold text-white')}
      style={{ width: taille, height: taille, fontSize: Math.round(taille / 2.6) }}
    >
      {initiales || '·'}
    </span>
  );
}
