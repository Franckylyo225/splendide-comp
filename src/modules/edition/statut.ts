/** Le statut d'une édition n'est plus stocké : il se **déduit des dates**.
 *
 *  C'est ce qui permet aux deux premières bascules de se faire seules, sans
 *  tâche planifiée ni intervention de l'équipe. Il n'y a donc plus de colonne
 *  à oublier de changer, ni d'écart possible entre la date affichée au public
 *  et l'état réel du vote : la fenêtre est la seule vérité.
 *
 *  Fonction pure, sans base ni React : c'est elle qui décide si on peut voter.
 */

export type StatutEdition =
  | 'brouillon'
  | 'votes_a_venir'
  | 'votes_ouverts'
  | 'votes_clos'
  | 'resultats_publies';

export type EtatEdition = {
  estPubliee: boolean;
  ouvertureVotes: Date | null;
  fermetureVotes: Date | null;
  resultatsPubliesLe: Date | null;
};

export function statutEdition(e: EtatEdition, maintenant: Date): StatutEdition {
  // La proclamation est manuelle et définitive : elle gagne sur les dates.
  // C'est aussi ce qui tient lieu d'archivage — une édition proclamée reste
  // consultable dans le palmarès, et plus rien ne la fait bouger.
  if (e.resultatsPubliesLe) return 'resultats_publies';

  // Tant qu'elle n'est pas en ligne, ou qu'aucune fenêtre n'est posée, il n'y a
  // rien à montrer au public : on la complète.
  if (!e.estPubliee || !e.ouvertureVotes) return 'brouillon';

  if (maintenant < e.ouvertureVotes) return 'votes_a_venir';
  if (e.fermetureVotes && maintenant > e.fermetureVotes) return 'votes_clos';
  return 'votes_ouverts';
}

/** Ce que l'équipe lit sur la carte de l'édition, au back-office. */
export const LIBELLE_STATUT: Record<StatutEdition, string> = {
  brouillon: 'Brouillon',
  votes_a_venir: 'Votes à venir',
  votes_ouverts: 'Votes ouverts',
  votes_clos: 'Votes fermés',
  resultats_publies: 'Résultats publiés',
};

/** Un écran, une tâche, un bouton : voici le bouton, par statut. */
export const ACTION_STATUT: Record<StatutEdition, { libelle: string; onglet: string }> = {
  brouillon: { libelle: 'Compléter', onglet: 'finalistes' },
  votes_a_venir: { libelle: 'Compléter', onglet: 'finalistes' },
  votes_ouverts: { libelle: 'Voir les votes', onglet: 'votes' },
  votes_clos: { libelle: 'Saisir les notes du jury', onglet: 'resultats' },
  resultats_publies: { libelle: 'Voir les résultats', onglet: 'resultats' },
};

/** Peut-on encore voter ? Les écrans publics et le service de vote s'appuient
 *  tous les deux là-dessus, pour qu'un bouton ne promette jamais un vote que
 *  la base refusera. */
export function votesOuverts(e: EtatEdition, maintenant: Date): boolean {
  return statutEdition(e, maintenant) === 'votes_ouverts';
}
