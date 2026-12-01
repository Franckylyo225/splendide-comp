/** Règles du vote, sans accès à la base ni à React : des fonctions pures,
 *  testables, qui décident. Le service (service.ts) les applique. */

import { statutEdition, type EtatEdition, type StatutEdition } from '@/modules/edition/statut';

export type EtatFiche =
  | 'ouvert'
  | 'pas_encore_ouvert'
  | 'votes_clos'
  | 'candidate_retiree'
  | 'deja_vote';

export type RefusVote =
  | 'votes_fermes'
  | 'hors_fenetre'
  | 'candidate_indisponible'
  | 'deja_vote'
  | 'trop_de_demandes';

export type ContexteEdition = EtatEdition;

export type ContexteParticipation = {
  publiee: boolean;
  consentementNomPhoto: boolean;
};

/** La fenêtre de vote est-elle ouverte à cet instant ? Déduite des dates, comme
 *  au back-office et comme dans le déclencheur `votes_fenetre` : une seule
 *  règle, trois endroits qui la lisent de la même façon. */
export function fenetreOuverte(edition: ContexteEdition, maintenant: Date): boolean {
  return statutEdition(edition, maintenant) === 'votes_ouverts';
}

/** La candidate peut-elle recevoir des voix ?
 *
 *  Il n'y a plus de statut de candidate : être publiée, c'est être en lice. Le
 *  consentement nom-et-photo reste décisif — sans lui, la fiche n'existe pas
 *  publiquement, donc elle ne peut pas recevoir de vote. */
export function candidateVotable(p: ContexteParticipation): boolean {
  return p.publiee && p.consentementNomPhoto;
}

/** État affiché par le bouton Voter de la fiche. */
export function etatDeLaFiche(
  edition: ContexteEdition,
  participation: ContexteParticipation,
  maintenant: Date,
  dejaVote = false,
): EtatFiche {
  if (!candidateVotable(participation)) return 'candidate_retiree';

  const statut: StatutEdition = statutEdition(edition, maintenant);
  if (statut === 'votes_clos' || statut === 'resultats_publies') return 'votes_clos';
  if (statut === 'votes_a_venir' || statut === 'brouillon') return 'pas_encore_ouvert';
  if (dejaVote) return 'deja_vote';
  return 'ouvert';
}
