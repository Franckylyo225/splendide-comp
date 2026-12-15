import Link from 'next/link';
import clsx from 'clsx';
import { Heart } from 'lucide-react';
import type { CarteFinaliste } from '@/modules/candidates/requetes';
import { BadgeCategorie } from '@/ui/primitives/Badge';
import { CompteurVoixCarte } from './CompteurVoix';
import { PhotoCandidate } from './PhotoCandidate';

export type ModeCarte = 'vote' | 'fiche' | 'clos' | 'deja' | 'retiree';

type Props = {
  finaliste: CarteFinaliste;
  mode?: ModeCarte;
  /** Masque l'activité : utilisé dans le carrousel « Autres finalistes ». */
  compact?: boolean;
  /** Voix du public. Laisser indéfini tant que personne n'a voté : afficher
   *  « 0 voix » sur dix-sept cartes à l'ouverture ne renseigne personne.
   *  Dès la première voix, en revanche, **toutes** les cartes portent leur
   *  compteur, y compris celles à zéro : cacher les zéros seuls laisserait
   *  croire que la liste est plus serrée qu'elle ne l'est. */
  voix?: number;
};

const ACTIONS: Record<ModeCarte, string> = {
  vote: 'Voter',
  fiche: 'Voir la fiche',
  clos: 'Voir la fiche',
  deja: 'Voir la fiche',
  retiree: 'Voir la fiche',
};

export function CandidateCard({ finaliste, mode = 'vote', compact = false, voix }: Props) {
  const lien = `/vote/${finaliste.slug}`;
  const nomComplet = `${finaliste.prenom} ${finaliste.nom}`;

  return (
    <article
      className={clsx(
        'flex flex-col overflow-hidden rounded-bloc border-2 border-gris-200 bg-white',
        mode === 'retiree' && 'opacity-70',
      )}
    >
      <Link href={lien} className="relative block aspect-[4/5] overflow-hidden" tabIndex={-1} aria-hidden="true">
        <PhotoCandidate
          photoUrl={finaliste.photoUrl}
          alt=""
          numero={finaliste.numero}
          tailles="(max-width: 768px) 45vw, 280px"
        />
        <span className="absolute left-s-3 top-s-3 rounded-pilule bg-white/90 px-s-3 py-s-1 text-micro font-bold tracking-wide">
          {String(finaliste.numero).padStart(2, '0')}
        </span>
      </Link>

      <div className="flex flex-1 flex-col gap-s-3 p-s-4">
        <h3 className="text-titre-m font-bold leading-tight">
          <Link href={lien} className="hover:text-rose-600">
            {nomComplet}
          </Link>
        </h3>

        <div className="flex flex-wrap gap-s-2">
          <BadgeCategorie>{finaliste.categorie.nom}</BadgeCategorie>
        </div>

        {!compact && finaliste.activite && (
          <p className="text-petit text-gris-600">{finaliste.activite}</p>
        )}

        {voix !== undefined && <CompteurVoixCarte voix={voix} />}

        <div className="mt-auto pt-s-2">
          {mode === 'vote' ? (
            <Link
              href={lien}
              data-cta
              className="flex min-h-cible-candidate w-full items-center justify-center gap-s-2 rounded-pilule bg-rose-500 font-bold uppercase tracking-wide text-white transition-colors duration-normale hover:bg-rose-600"
            >
              <Heart size={18} strokeWidth={2} aria-hidden="true" />
              <span>
                {ACTIONS.vote}
                <span className="sr-only"> pour {nomComplet}</span>
              </span>
            </Link>
          ) : (
            <Link
              href={lien}
              className="flex min-h-cible-candidate w-full items-center justify-center rounded-pilule border-2 border-noir font-bold uppercase tracking-wide text-noir transition-colors duration-normale hover:bg-noir hover:text-white"
            >
              {ACTIONS[mode]}
              <span className="sr-only"> de {nomComplet}</span>
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

/** Squelette de chargement, aux dimensions exactes de la carte. */
export function CandidateCardSquelette() {
  return (
    <div className="overflow-hidden rounded-bloc border-2 border-gris-200 bg-white" aria-hidden="true">
      <div className="aspect-[4/5] animate-pulse bg-gris-100" />
      <div className="space-y-s-3 p-s-4">
        <div className="h-5 w-3/4 animate-pulse rounded bg-gris-100" />
        <div className="h-6 w-1/2 animate-pulse rounded-pilule bg-gris-100" />
        <div className="h-12 w-full animate-pulse rounded-pilule bg-gris-100" />
      </div>
    </div>
  );
}
