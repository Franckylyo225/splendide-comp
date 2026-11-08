'use client';

import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { Check, Heart } from 'lucide-react';
import type { EtatFiche } from '@/modules/vote/regles';
import { MESSAGES } from '@/modules/vote/messages';
import { VoteFlow } from './VoteFlow';

type Props = {
  slug: string;
  prenom: string;
  categorie: string;
  lienPartage: string;
  /** État calculé au rendu, sans connaître le visiteur : la page reste en cache. */
  etatInitial: EtatFiche;
  dateOuverture?: string;
  dateResultats?: string;
  taille?: 'principal' | 'collant' | 'carte';
  /** Faux pendant la recette : la saisie du numéro vaut vote. */
  exigeCode?: boolean;
};

/** Bouton Voter.
 *
 *  Sans JavaScript, c'est un formulaire qui poste vers /vote/[slug]/voter : le
 *  vote fonctionne quand même, en passant par des pages de saisie. Avec
 *  JavaScript, le clic est intercepté et ouvre la modale.
 *
 *  L'état « déjà voté » n'est pas rendu par le serveur — il dépend du visiteur,
 *  et la page doit rester en cache. Il est corrigé après hydratation par un
 *  appel à /api/vote/etat (docs/ARCHITECTURE.md §4). */
export function VoteButton({
  slug,
  prenom,
  categorie,
  lienPartage,
  etatInitial,
  dateOuverture,
  dateResultats,
  taille = 'principal',
  exigeCode = true,
}: Props) {
  const [etat, setEtat] = useState<EtatFiche | 'vient_de_voter'>(etatInitial);
  const [sessionVerifiee, setSessionVerifiee] = useState(false);
  const [modaleOuverte, setModaleOuverte] = useState(false);
  const [succes, setSucces] = useState(false);

  useEffect(() => {
    if (etatInitial !== 'ouvert') return;
    let vivant = true;
    fetch(`/api/vote/etat?slug=${encodeURIComponent(slug)}`)
      .then((r) => r.json())
      .then((e) => {
        if (!vivant || !e.connu) return;
        setSessionVerifiee(Boolean(e.sessionVerifiee));
        if (e.dejaVote) setEtat('deja_vote');
      })
      .catch(() => {
        // Hors ligne : on laisse le bouton actif. Le serveur arbitrera.
      });
    return () => {
      vivant = false;
    };
  }, [slug, etatInitial]);

  const indisponible =
    etat === 'votes_clos' || etat === 'pas_encore_ouvert' || etat === 'candidate_retiree';

  const libelle = () => {
    if (succes) return MESSAGES.voteEnregistre;
    switch (etat) {
      case 'deja_vote':
      case 'vient_de_voter':
        return MESSAGES.dejaVoteCourt;
      case 'votes_clos':
        return dateResultats ? MESSAGES.resultatsLe(dateResultats) : MESSAGES.votesClos;
      case 'pas_encore_ouvert':
        return dateOuverture ? MESSAGES.pasEncoreOuvert(dateOuverture) : 'Votes bientôt ouverts';
      case 'candidate_retiree':
        return MESSAGES.candidateRetiree;
      default:
        return MESSAGES.voterPour(prenom);
    }
  };

  const classes = clsx(
    'flex w-full items-center justify-center gap-s-3 rounded-pilule font-bold uppercase tracking-wide',
    'transition-colors duration-normale',
    taille === 'carte' ? 'min-h-cible-candidate text-corps-m' : 'min-h-vote text-corps-l md:min-h-[60px]',
    succes
      ? 'bg-succes text-white'
      : indisponible || etat === 'deja_vote' || etat === 'vient_de_voter'
        ? 'cursor-not-allowed bg-gris-200 text-gris-600'
        : 'bg-rose-500 text-white hover:bg-rose-600',
  );

  const bloque = indisponible || etat === 'deja_vote' || etat === 'vient_de_voter';

  return (
    <>
      <form
        method="post"
        action={`/vote/${slug}/voter`}
        onSubmit={(e) => {
          if (bloque) {
            e.preventDefault();
            return;
          }
          // Avec JavaScript, on reste sur la page : la modale prend le relais.
          e.preventDefault();
          setModaleOuverte(true);
        }}
      >
        <button type="submit" className={classes} disabled={bloque} data-etat={succes ? 'succes' : etat}>
          {succes ? (
            <Check size={22} strokeWidth={3} aria-hidden="true" />
          ) : (
            !bloque && <Heart size={22} strokeWidth={2} aria-hidden="true" />
          )}
          {libelle()}
        </button>
      </form>

      {(etat === 'deja_vote' || etat === 'vient_de_voter') && taille !== 'carte' && (
        <p className="mt-s-2 text-center text-petit text-gris-600">{MESSAGES.dejaVoteAide}</p>
      )}

      {modaleOuverte && (
        <VoteFlow
          slug={slug}
          prenom={prenom}
          categorie={categorie}
          lienPartage={lienPartage}
          sessionVerifiee={sessionVerifiee}
          exigeCode={exigeCode}
          onFermer={() => setModaleOuverte(false)}
          onVoteEnregistre={() => {
            setSucces(true);
            setTimeout(() => {
              setSucces(false);
              setEtat('vient_de_voter');
            }, 1500);
          }}
        />
      )}
    </>
  );
}

/** Barre collante en bas d'écran, sur mobile uniquement.
 *  Elle n'apparaît que lorsque le bouton principal a quitté l'écran. */
export function VoteButtonCollant(props: Props) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const cible = document.getElementById('vote-principal');
    if (!cible) return;
    const observateur = new IntersectionObserver(([e]) => setVisible(!e.isIntersecting), {
      rootMargin: '-80px 0px 0px 0px',
    });
    observateur.observe(cible);
    return () => observateur.disconnect();
  }, []);

  return (
    <div
      className={clsx(
        'fixed inset-x-0 bottom-0 z-40 border-t border-gris-200 bg-white p-s-3 shadow-collante md:hidden',
        'transition-transform duration-normale',
        visible ? 'translate-y-0' : 'translate-y-full',
      )}
    >
      <VoteButton {...props} taille="collant" />
    </div>
  );
}
