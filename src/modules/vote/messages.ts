/** Microcopie du parcours de vote, au mot près.
 *  Source : brief §6.5 et §11.2, et la planche design/screens/png/M-Etats-vote.png.
 *  Un message affiché au votant ne s'improvise pas dans un composant : il vient
 *  d'ici, et les tests vérifient qu'on envoie le bon. */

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

  // Étape 1 — numéro
  titreNumero: 'Ton numéro WhatsApp',
  libelleNumero: 'Numéro de téléphone',
  aideGratuite:
    'Gratuit. On t’envoie un code à 6 chiffres pour vérifier que tu es bien une personne.',
  /** Édition sans vérification par code : on ne promet pas un code qui n'arrivera pas. */
  aideSansCode: 'Gratuit. Ton numéro sert uniquement à vérifier que tu ne votes qu’une fois.',
  actionRecevoirCode: 'Recevoir mon code',
  pourquoiNumero: 'Pourquoi mon numéro ?',
  reponsePourquoiNumero:
    'Ton numéro sert uniquement à vérifier ton vote. Il n’est jamais publié ni revendu.',

  // Étape 2 — code
  titreCode: 'Entre le code reçu',
  envoyeSur: (canal: string, numeroMasque: string) => `Envoyé sur ${canal} au ${numeroMasque}`,
  nouveauCodeDans: (secondes: number) =>
    `Nouveau code dans 0:${String(secondes).padStart(2, '0')}`,
  pasRecuLeCode: 'Je n’ai pas reçu le code',
  recevoirParSms: 'Recevoir par SMS',
  changerDeNumero: 'Changer de numéro',
  actionValider: 'Valider mon vote',

  // Étape 3 — merci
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
  numeroIncomplet: 'Ce numéro ne semble pas complet.',
  indicatifNonAutorise:
    'Les votes sont ouverts aux numéros de Côte d’Ivoire et de la diaspora.',
  codeFaux: (essaisRestants: number) =>
    essaisRestants > 1
      ? `Ce code n’est pas le bon. Il te reste ${essaisRestants} essais.`
      : 'Ce code n’est pas le bon. Il te reste 1 essai.',
  codeEpuise: 'Trop d’essais. Demande un nouveau code.',
  codeExpire: 'Ce code a expiré. On t’en envoie un nouveau.',
  dejaVoteCategorie: (categorie: string) =>
    `Tu as déjà voté pour une ${categorie} aujourd’hui. Reviens demain !`,
  votesFermesPendantParcours: 'Les votes viennent de fermer. Merci d’avoir participé !',
  tropDeDemandes: 'Trop de demandes depuis cette connexion. Réessaie dans quelques minutes.',
  serviceIndisponible: 'On rencontre un souci technique. Réessaie dans 2 minutes.',
  horsLigne: 'Connexion perdue. Ton vote n’est pas encore enregistré.',
  reessayer: 'Réessayer',
  numeroBloque: 'Ce numéro ne peut plus voter. Écris-nous si tu penses que c’est une erreur.',

  // Repères
  uneVoixParJour: '1 vote par catégorie et par jour',
  reglement: 'Règlement',
  faisVoterTesProches: 'Fais voter tes proches',
} as const;

/** Masque un numéro pour l'affichage : « +225 •• •• •• 67 12 ». */
export function masquerNumero(e164: string): string {
  const quatre = e164.slice(-4);
  const indicatif = e164.slice(0, e164.length - 10);
  return `${indicatif} •• •• •• ${quatre.slice(0, 2)} ${quatre.slice(2)}`;
}

/** Traduction d'un code d'erreur en message, pour les pages du parcours sans
 *  JavaScript, où l'erreur voyage dans l'URL plutôt que dans une réponse JSON. */
export function messageErreur(
  code: string | null | undefined,
  params: { categorie?: string; essais?: number } = {},
): string | null {
  if (!code) return null;
  switch (code) {
    case 'numero_invalide':
      return MESSAGES.numeroIncomplet;
    case 'indicatif_non_autorise':
      return MESSAGES.indicatifNonAutorise;
    case 'deja_vote':
      return params.categorie
        ? MESSAGES.dejaVoteCategorie(params.categorie)
        : MESSAGES.dejaVoteCourt;
    case 'votes_fermes':
    case 'hors_fenetre':
      return MESSAGES.votesFermesPendantParcours;
    case 'candidate_indisponible':
      return MESSAGES.candidateRetiree;
    case 'numero_bloque':
      return MESSAGES.numeroBloque;
    case 'trop_de_demandes':
      return MESSAGES.tropDeDemandes;
    case 'code_faux':
      return MESSAGES.codeFaux(params.essais ?? 1);
    case 'code_expire':
      return MESSAGES.codeExpire;
    case 'code_epuise':
      return MESSAGES.codeEpuise;
    case 'intention_inconnue':
    case 'erreur_technique':
      return MESSAGES.serviceIndisponible;
    default:
      return MESSAGES.serviceIndisponible;
  }
}
