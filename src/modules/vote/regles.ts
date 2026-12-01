/** Règles du vote, sans accès à la base ni à React : des fonctions pures,
 *  testables, qui décident. Le service (service.ts) les applique. */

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

export type ContexteEdition = {
  phase: string;
  ouverture: Date | null;
  fermeture: Date | null;
};

export type ContexteParticipation = {
  statut: string;
  publiee: boolean;
  consentementNomPhoto: boolean;
};

/** La fenêtre de vote est-elle ouverte à cet instant ? */
export function fenetreOuverte(edition: ContexteEdition, maintenant: Date): boolean {
  if (edition.phase !== 'votes_ouverts') return false;
  if (!edition.ouverture || maintenant < edition.ouverture) return false;
  if (edition.fermeture && maintenant > edition.fermeture) return false;
  return true;
}

/** La candidate peut-elle recevoir des voix ? */
export function candidateVotable(p: ContexteParticipation): boolean {
  return p.publiee && p.consentementNomPhoto && (p.statut === 'finaliste' || p.statut === 'laureate');
}

/** État affiché par le bouton Voter de la fiche. */
export function etatDeLaFiche(
  edition: ContexteEdition,
  participation: ContexteParticipation,
  maintenant: Date,
  dejaVote = false,
): EtatFiche {
  if (!candidateVotable(participation)) return 'candidate_retiree';
  if (edition.phase === 'votes_clos' || edition.phase === 'resultats') return 'votes_clos';
  if (edition.ouverture && maintenant < edition.ouverture) return 'pas_encore_ouvert';
  if (edition.fermeture && maintenant > edition.fermeture) return 'votes_clos';
  if (edition.phase !== 'votes_ouverts') return 'pas_encore_ouvert';
  if (dejaVote) return 'deja_vote';
  return 'ouvert';
}

