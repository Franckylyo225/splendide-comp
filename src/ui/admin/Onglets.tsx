import Link from 'next/link';
import clsx from 'clsx';

export type Onglet = { cle: string; libelle: string; href: string };

/** Onglets du back-office : de vrais liens, pas des boutons JavaScript.
 *  Chaque section a son adresse, donc elle se partage, se recharge et
 *  s'ouvre dans un nouvel onglet. */
export function Onglets({
  actif,
  onglets,
  etiquette,
}: {
  actif: string;
  onglets: Onglet[];
  etiquette: string;
}) {
  return (
    <nav aria-label={etiquette} className="mt-s-6 border-b border-gris-200">
      <ul className="-mb-px flex flex-wrap gap-s-1">
        {onglets.map((o) => {
          const courant = o.cle === actif;
          return (
            <li key={o.cle}>
              <Link
                href={o.href}
                aria-current={courant ? 'page' : undefined}
                className={clsx(
                  'flex min-h-cible items-center border-b-2 px-s-4 font-bold',
                  courant
                    ? 'border-rose-500 text-rose-600'
                    : 'border-transparent text-gris-600 hover:border-gris-400 hover:text-noir',
                )}
              >
                {o.libelle}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
