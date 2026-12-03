import Image from 'next/image';
import Link from 'next/link';
import clsx from 'clsx';
import { Avatar } from './Avatar';

/** Trois entrées, et trois seulement. Le menu ne porte plus l'état d'une
 *  édition : il y en a plusieurs, et c'est l'accueil qui les montre avec leur
 *  statut. */
export type EntreeAdmin = 'competitions' | 'partenaires' | 'compte';

type Props = {
  active: EntreeAdmin;
  utilisateur: { nom: string; photoUrl?: string | null };
};

export function AdminNav({ active, utilisateur }: Props) {
  const entrees: { cle: EntreeAdmin; libelle: string; href: string }[] = [
    { cle: 'competitions', libelle: 'Compétitions', href: '/admin' },
    { cle: 'partenaires', libelle: 'Partenaires', href: '/admin/partenaires' },
    { cle: 'compte', libelle: 'Mon compte', href: '/admin/parametres' },
  ];

  return (
    <nav
      aria-label="Navigation du back-office"
      className="flex w-full shrink-0 flex-col bg-nuit-900 text-white md:sticky md:top-0 md:h-screen md:w-[248px]"
    >
      <div className="border-b border-nuit-700 p-s-5">
        <Link href="/admin" className="flex items-center gap-s-3">
          <Image
            src="/logos/splendide-wordmark-blanc.png"
            alt="Splendide Compétition"
            width={240}
            height={88}
            className="h-7 w-auto"
          />
        </Link>
        <p className="surtitre mt-s-4 text-gris-500">Back-office</p>
      </div>

      <ul className="flex-1 overflow-y-auto p-s-3">
        {entrees.map((e) => (
          <li key={e.cle}>
            <Link
              href={e.href}
              aria-current={active === e.cle ? 'page' : undefined}
              className={clsx(
                'flex min-h-cible items-center gap-s-3 rounded-champ px-s-4 font-bold',
                active === e.cle
                  ? 'bg-rose-500 text-white'
                  : 'text-gris-300 hover:bg-nuit-800 hover:text-white',
              )}
            >
              {e.libelle}
            </Link>
          </li>
        ))}
      </ul>

      <div className="border-t border-nuit-700 p-s-5">
        <div className="flex items-center gap-s-3">
          <Avatar photoUrl={utilisateur.photoUrl ?? null} nom={utilisateur.nom} taille={40} />
          <div className="min-w-0">
            <p className="truncate font-bold">{utilisateur.nom}</p>
            <p className="truncate text-petit text-gris-500">Administrateur</p>
          </div>
        </div>
        <form method="post" action="/admin/deconnexion" className="mt-s-4">
          <button
            type="submit"
            className="min-h-cible w-full rounded-pilule border border-nuit-600 px-s-4 font-bold hover:border-white"
          >
            Déconnexion
          </button>
        </form>
      </div>
    </nav>
  );
}

/** En-tête de page du back-office. */
export function TitreAdmin({
  titre,
  sousTitre,
  action,
}: {
  titre: string;
  sousTitre?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-s-4">
      <div>
        <h1 className="font-display text-display-s">{titre}</h1>
        {sousTitre && <p className="mt-s-2 text-petit text-gris-600">{sousTitre}</p>}
      </div>
      {action}
    </div>
  );
}
