import Link from 'next/link';
import clsx from 'clsx';

type Option = { valeur: string; libelle: string; compte?: number };

type Props = {
  options: Option[];
  actif: string;
  /** Construit l'URL d'une option : les filtres sont de vrais liens, donc ils
   *  fonctionnent sans JavaScript et restent partageables. */
  lien: (valeur: string) => string;
  etiquette: string;
  variante?: 'onglets' | 'puces';
};

export function FiltreLiens({ options, actif, lien, etiquette, variante = 'puces' }: Props) {
  const onglets = variante === 'onglets';

  return (
    <nav aria-label={etiquette}>
      <ul className={clsx('flex flex-wrap gap-s-2', onglets && 'rounded-pilule bg-gris-50 p-s-1')}>
        {options.map((o) => {
          const choisi = o.valeur === actif;
          return (
            <li key={o.valeur}>
              <Link
                href={lien(o.valeur)}
                aria-current={choisi ? 'true' : undefined}
                scroll={false}
                className={clsx(
                  'inline-flex min-h-cible-candidate items-center rounded-pilule px-s-6 font-bold',
                  'transition-colors duration-normale',
                  choisi
                    ? 'bg-noir text-white'
                    : onglets
                      ? 'text-noir hover:bg-white'
                      : 'border-2 border-gris-200 text-noir hover:border-noir',
                )}
              >
                {o.libelle}
                {o.compte !== undefined && (
                  <span className={clsx('ml-s-2 text-petit', choisi ? 'text-gris-300' : 'text-gris-600')}>
                    · {o.compte}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
