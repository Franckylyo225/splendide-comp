/** Le modèle d'une édition neuve.
 *
 *  Une seule source pour deux usages : le jeu de données de développement
 *  (`scripts/seed.ts`) et l'assistant de création du back-office. Sans ce
 *  fichier, les deux divergent au premier changement de format.
 *
 *  Rien ici n'est inventé : les catégories viennent du brief (§5, §6). Les
 *  montants des prix, eux, changent d'une année à l'autre et restent
 *  `[À VALIDER]` : l'assistant les reprend de l'édition précédente plutôt que
 *  de les figer dans le code.
 */

import type { StatutEdition } from './statut';

/** Textes du bandeau d'accueil, saisis en back-office pour chaque phase. */
export type TextePhase = {
  surtitre: string;
  ligne1: string;
  ligne2: string;
  accent: string;
  sous_titre: string;
  action: string;
};

/** Les textes de bandeau suivent les statuts déduits de `statut.ts` : un
 *  bandeau par statut, et rien à poser à la main. */
export type PhaseEdition = StatutEdition;

/** Zones et étapes sont devenues du texte libre : plus d'écran par étape, plus
 *  de zone à rattacher. Voici la description de l'édition 2026 telle que la
 *  migration 0009 l'a repliée, reprise ici pour le jeu de données. */
export const DESCRIPTION_2026 = [
  'Région à l’honneur : Le Ghô',
  '',
  'Zones : Abidjan et communes périphériques, Le Ghô',
  '',
  'Étapes :',
  '- Inscription : Gratuite',
  '- Journées Splendide',
  '- Qualification : vente en communauté : Durée à confirmer',
  '- Prospection d’entreprise : 2 semaines',
  '- Finale digitale',
  '- Cérémonie de récompense',
].join('\n');

/** Les deux catégories du format : le diplôme sépare, il ne départage pas. */
export const CATEGORIES_PAR_DEFAUT: {
  code: string;
  nom: string;
  descriptionSimple: string;
  niveauEtudesMin: string | null;
}[] = [
  {
    code: 'autodidacte',
    nom: 'Autodidacte',
    descriptionSimple:
      'Tu n’as pas été à l’école, ou tu as arrêté tôt ? Cette catégorie est pour toi.',
    niveauEtudesMin: null,
  },
  {
    code: 'diplomee',
    nom: 'Diplômée',
    descriptionSimple:
      'Tu as au moins une première année après le bac ? Cette catégorie est pour toi.',
    niveauEtudesMin: 'bac+1',
  },
];

/** Les sept étapes du format. Les durées contradictoires entre la plaquette et
 *  le dossier partenaire restent en texte libre (brief V7) ; la demi-finale de
 *  vente publique est désactivée jusqu'à confirmation (V8). */
export const FAQ_VOTE_PAR_DEFAUT: { q: string; r: string }[] = [
  {
    q: 'Est-ce que le vote est payant ?',
    r: 'Non. Le vote est 100 % gratuit. Seule ta connexion internet est à ta charge.',
  },
  {
    q: 'Combien de fois je peux voter ?',
    r: 'Une fois par jour, toutes catégories confondues : une seule finaliste reçoit ta voix du jour. Reviens demain pour voter de nouveau, jusqu’à la clôture.',
  },
  {
    q: 'Est-ce que je dois m’inscrire ou donner mon numéro ?',
    r: 'Non. Le vote se fait en un clic, sans inscription et sans numéro de téléphone. Ton appareil est reconnu par un identifiant déposé sur ton navigateur, qui ne contient aucune donnée personnelle.',
  },
  {
    q: 'Je vis hors de Côte d’Ivoire, je peux voter ?',
    r: 'Oui, depuis la plupart des pays où vit la diaspora. La liste des pays est dans le règlement.',
  },
];

/** Textes du bandeau pour les six phases, dans la langue du site.
 *
 *  Ce sont des valeurs de départ : l'équipe les réécrit en back-office sans
 *  déploiement. Aucun montant n'est inventé — le million de francs du premier
 *  prix est celui annoncé par les sources depuis 2025. */
export function textesPhaseParDefaut(annee: number): Record<PhaseEdition, TextePhase> {
  return {
    brouillon: {
      surtitre: 'Étape en cours : prospection',
      ligne1: 'Elles vendent',
      ligne2: 'sur le terrain.',
      accent: 'Suis-les.',
      sous_titre:
        'Les candidates vendent de vrais produits. La finale digitale arrive : prépare ton vote.',
      action: 'Suivre la compétition',
    },
    votes_a_venir: {
      surtitre: 'Finale digitale · bientôt',
      ligne1: 'Quelle vendeuse',
      ligne2: 'remportera',
      accent: '1 000 000 FCFA ?',
      sous_titre:
        'Les finalistes ont vendu sur le terrain. Les votes ouvrent bientôt : prépare ton choix.',
      action: 'Voir les finalistes',
    },
    votes_ouverts: {
      surtitre: 'Finale digitale · votes ouverts',
      ligne1: 'Quelle vendeuse',
      ligne2: 'remportera',
      accent: '1 000 000 FCFA ?',
      sous_titre:
        'Les finalistes ont vendu sur le terrain. Regarde leur vidéo de vente et choisis ta Splendide. C’est gratuit.',
      action: 'Voter maintenant',
    },
    votes_clos: {
      surtitre: 'Votes clos · résultats bientôt',
      ligne1: 'Merci pour',
      ligne2: 'tes votes.',
      accent: 'Résultats bientôt',
      sous_titre:
        'Les votes sont gelés et vérifiés. Le jury termine. Les lauréates seront proclamées à la cérémonie.',
      action: 'Revoir les finalistes',
    },
    resultats_publies: {
      surtitre: `Palmarès ${annee}`,
      ligne1: 'Les lauréates',
      ligne2: 'sont',
      accent: 'connues.',
      sous_titre:
        'Le classement est publié : note du jury, vote du public et ventes réelles. Découvre les lauréates et leurs chiffres.',
      action: 'Voir le palmarès',
    },
  };
}
