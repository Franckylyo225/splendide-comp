/** Règles du vote, sans accès à la base ni à React : des fonctions pures,
 *  testables, qui décident. Le service (service.ts) les applique, les routes
 *  les exposent, les écrans les affichent — personne ne les réécrit.
 *
 *  Ordre des contrôles volontairement strict (brief §6.4) : tout ce qui est
 *  gratuit passe avant ce qui coûte. On ne dépense jamais un code pour un vote
 *  qui sera refusé de toute façon. */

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
  | 'indicatif_non_autorise'
  | 'numero_invalide'
  | 'numero_bloque'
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

/** État affiché par le bouton Voter de la fiche.
 *  `dejaVote` vient de la session du votant : il est résolu côté client après
 *  hydratation, pour que la page reste en cache (docs/ARCHITECTURE.md §4). */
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

export type ControlePrealable = {
  edition: ContexteEdition;
  participation: ContexteParticipation;
  maintenant: Date;
  indicatifAutorise: boolean;
  dejaVoteAujourdhui: boolean;
  votantBloque: boolean;
};

/** Contrôles à passer avant d'envoyer un code. Renvoie le premier refus, ou null.
 *  Rien n'est dépensé tant que cette fonction n'a pas dit oui. */
export function refusAvantEnvoi(c: ControlePrealable): RefusVote | null {
  if (c.edition.phase !== 'votes_ouverts') return 'votes_fermes';
  if (!fenetreOuverte(c.edition, c.maintenant)) return 'hors_fenetre';
  if (!candidateVotable(c.participation)) return 'candidate_indisponible';
  if (!c.indicatifAutorise) return 'indicatif_non_autorise';
  if (c.votantBloque) return 'numero_bloque';
  if (c.dejaVoteAujourdhui) return 'deja_vote';
  return null;
}

/** Code à usage unique : encore valable ? */
export function etatDuCode(
  demande: { expireLe: Date; valideLe: Date | null; tentatives: number },
  tentativesMax: number,
  maintenant: Date,
): 'utilisable' | 'expire' | 'deja_consomme' | 'tentatives_epuisees' {
  if (demande.valideLe) return 'deja_consomme';
  if (maintenant > demande.expireLe) return 'expire';
  if (demande.tentatives >= tentativesMax) return 'tentatives_epuisees';
  return 'utilisable';
}
