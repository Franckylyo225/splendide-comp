/** Microcopie du parcours de vote, au mot près.
 *
 *  Source : brief §6.5 et §11.2, et la planche design/screens/png/M-Etats-vote.png.
 *  Un message affiché au votant ne s'improvise pas dans un composant : il vient
 *  d'ici, et les tests vérifient qu'on envoie le bon.
 *
 *  Tout ce qui parlait de numéro de téléphone et de code à six chiffres est
 *  parti avec la vérification par téléphone : le vote se fait en un clic. Garder
 *  ces textes « au cas où » aurait fini par en remettre un à l'écran. */

export const MESSAGES = {
  // Bouton
  voterPour: (prenom: string) => `Voter pour ${prenom}`,
  voteEnCours: 'Vote en cours…',
  voteEnregistre: 'Vote enregistré',
  dejaVoteCourt: 'Tu as déjà voté aujourd’hui',
  dejaVoteAide: 'Reviens demain à 00 h 00. En attendant, partage !',
  pasEncoreOuvert: (date: string) => `Les votes ouvrent le ${date}`,
  votesClos: 'Votes clos',
  resultatsLe: (date: string) => `Résultats le ${date}`,
  candidateRetiree: 'Ne participe plus à la finale',

  // Après le vote
  merci: 'Merci !',
  voteEnregistrePour: (prenom: string) => `Ton vote pour ${prenom} est enregistré.`,
  reviensDemain: 'Tu pourras voter de nouveau demain à partir de 00 h 00.',
  partagerWhatsApp: 'Partager sur WhatsApp',
  messagePartage: (prenom: string, lien: string) =>
    `Je viens de voter pour ${prenom} à Splendide Compétition. Vote aussi, c’est gratuit : ${lien}`,
  autreCategorieDisponible: (categorie: string) =>
    `Ton vote ${categorie} est encore disponible`,
  voirFinalistesCategorie: (categorie: string) => `Voir les finalistes ${categorie}`,

  // Erreurs du parcours
  dejaVoteCategorie: (categorie: string) =>
    `Tu as déjà voté pour une ${categorie} aujourd’hui. Reviens demain !`,
  votesFermesPendantParcours: 'Les votes viennent de fermer. Merci d’avoir participé !',
  /** Jeton absent, expiré, ou émis pour un autre appareil : dans les trois cas
   *  recharger la page est la bonne réponse, et en dire plus renseignerait un
   *  attaquant. */
  pageARecharger: 'Cette page a expiré. Recharge-la, puis vote de nouveau.',
  captchaRefuse: 'Nous n’avons pas pu vérifier que tu es bien une personne. Réessaie.',
  tropDeDemandes: 'Trop de demandes depuis cette connexion. Réessaie dans quelques minutes.',
  serviceIndisponible: 'On rencontre un souci technique. Réessaie dans 2 minutes.',
  horsLigne: 'Connexion perdue. Ton vote n’est pas encore enregistré.',
  reessayer: 'Réessayer',

  // Repères
  uneVoixParJour: '1 vote par catégorie et par jour',
  reglement: 'Règlement',
  faisVoterTesProches: 'Fais voter tes proches',
} as const;

/** Traduction d'un code d'erreur en message, pour les pages du parcours sans
 *  JavaScript, où l'erreur voyage dans l'URL plutôt que dans une réponse JSON. */
export function messageErreur(
  code: string | null | undefined,
  params: { categorie?: string } = {},
): string | null {
  if (!code) return null;
  switch (code) {
    case 'deja_vote':
      return params.categorie
        ? MESSAGES.dejaVoteCategorie(params.categorie)
        : MESSAGES.dejaVoteCourt;
    case 'votes_fermes':
    case 'hors_fenetre':
      return MESSAGES.votesFermesPendantParcours;
    case 'candidate_indisponible':
      return MESSAGES.candidateRetiree;
    case 'trop_de_demandes':
      return MESSAGES.tropDeDemandes;
    case 'appareil_manquant':
    case 'erreur_technique':
      return MESSAGES.serviceIndisponible;
    default:
      return MESSAGES.serviceIndisponible;
  }
}
