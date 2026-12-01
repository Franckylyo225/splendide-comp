/** Le modèle d'une édition neuve.
 *
 *  Une seule source pour deux usages : le jeu de données de développement
 *  (`scripts/seed.ts`) et l'assistant de création du back-office. Sans ce
 *  fichier, les deux divergent au premier changement de format.
 *
 *  Rien ici n'est inventé : les étapes, les catégories et la grille du jury
 *  viennent du brief (§5, §6, §7.3). Les montants des prix, eux, changent
 *  d'une année à l'autre et restent `[À VALIDER]` : l'assistant les reprend de
 *  l'édition précédente plutôt que de les figer dans le code.
 */

import type { CodeEtape } from './etapes';

/** Textes du bandeau d'accueil, saisis en back-office pour chaque phase. */
export type TextePhase = {
  surtitre: string;
  ligne1: string;
  ligne2: string;
  accent: string;
  sous_titre: string;
  action: string;
};

export type PhaseEdition =
  | 'competition_en_cours'
  | 'votes_ouverts'
  | 'votes_clos'
  | 'resultats'
  | 'archivee';

/** Côte d'Ivoire et pays de la diaspora (brief V3). */
export const INDICATIFS_PAR_DEFAUT = [
  '225',
  '33',
  '1',
  '39',
  '34',
  '32',
  '49',
  '44',
  '212',
  '226',
  '223',
  '221',
  '233',
];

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
export const ETAPES_PAR_DEFAUT: {
  code: CodeEtape;
  nom: string;
  description: string | null;
  dureeAffichee: string | null;
  estActive: boolean;
}[] = [
  {
    code: 'inscription',
    nom: 'Inscription',
    description: 'Vidéo de vente de 3 min envoyée sur WhatsApp',
    dureeAffichee: 'Gratuite',
    estActive: true,
  },
  {
    code: 'journees_splendide',
    nom: 'Journées Splendide',
    description: 'Ateliers droits des femmes, droit des affaires, techniques commerciales',
    dureeAffichee: null,
    estActive: true,
  },
  {
    code: 'qualification',
    nom: 'Qualification : vente en communauté',
    description: 'Vente de produits de marques partenaires, points journaliers',
    dureeAffichee: 'Durée à confirmer',
    estActive: true,
  },
  {
    code: 'prospection',
    nom: 'Prospection d’entreprise',
    description: 'Mise en situation dans le service commercial d’un sponsor',
    dureeAffichee: '2 semaines',
    estActive: true,
  },
  {
    code: 'demi_finale',
    nom: 'Demi-finale : vente publique',
    description: 'Stand sur un espace public',
    dureeAffichee: 'À confirmer',
    estActive: false,
  },
  {
    code: 'finale_digitale',
    nom: 'Finale digitale',
    description: 'Vidéo de vente diffusée, votes du public et notes du jury',
    dureeAffichee: null,
    estActive: true,
  },
  {
    code: 'ceremonie',
    nom: 'Cérémonie de récompense',
    description: 'Certificats, proclamation, lots, couverture média',
    dureeAffichee: null,
    estActive: true,
  },
];

/** Grille du jury proposée au brief §7.3, sur 20 points pondérés. */
export const CRITERES_PAR_DEFAUT: {
  nom: string;
  aide: string;
  poids: number;
  noteMax: number;
}[] = [
  {
    nom: 'Présentation du produit',
    aide: 'Le produit est montré, décrit, son usage est clair.',
    poids: 4,
    noteMax: 10,
  },
  {
    nom: 'Argumentaire commercial',
    aide: 'Bénéfices, prix, objections anticipées.',
    poids: 5,
    noteMax: 10,
  },
  {
    nom: 'Force de persuasion',
    aide: 'Conviction, posture, regard, énergie.',
    poids: 4,
    noteMax: 10,
  },
  {
    nom: 'Créativité de la vidéo',
    aide: 'Idée, mise en scène, originalité avec peu de moyens.',
    poids: 3,
    noteMax: 10,
  },
  {
    nom: 'Appel à l’action',
    aide: 'On sait quoi faire pour acheter.',
    poids: 2,
    noteMax: 10,
  },
  {
    nom: 'Qualité de l’expression',
    aide: 'Clarté du propos, maîtrise du temps imparti.',
    poids: 2,
    noteMax: 10,
  },
];

/** Questions du vote, reprises sur l'accueil et sur la fiche candidate. */
export const FAQ_VOTE_PAR_DEFAUT: { q: string; r: string }[] = [
  {
    q: 'Est-ce que le vote est payant ?',
    r: 'Non. Le vote est 100 % gratuit. Seule ta connexion internet est à ta charge.',
  },
  {
    q: 'Combien de fois je peux voter ?',
    r: 'Une fois par catégorie et par jour : un vote Autodidacte et un vote Diplômée, chaque jour, jusqu’à la clôture.',
  },
  {
    q: 'Pourquoi on me demande mon numéro ?',
    r: 'Pour vérifier que tu es une vraie personne. On t’envoie un code sur WhatsApp. Ton numéro n’est jamais publié ni revendu.',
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
    competition_en_cours: {
      surtitre: 'Étape en cours : prospection',
      ligne1: 'Elles vendent',
      ligne2: 'sur le terrain.',
      accent: 'Suis-les.',
      sous_titre:
        'Les candidates vendent de vrais produits. La finale digitale arrive : prépare ton vote.',
      action: 'Suivre la compétition',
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
    resultats: {
      surtitre: `Palmarès ${annee}`,
      ligne1: 'Les lauréates',
      ligne2: 'sont',
      accent: 'connues.',
      sous_titre:
        'Le classement est publié : note du jury, vote du public et ventes réelles. Découvre les lauréates et leurs chiffres.',
      action: 'Voir le palmarès',
    },
    archivee: {
      surtitre: `Édition ${annee} · palmarès`,
      ligne1: 'Elles ont vendu.',
      ligne2: 'Elles ont',
      accent: 'gagné.',
      sous_titre:
        'Cette édition est terminée. Découvre le palmarès et la façon dont la compétition se joue.',
      action: 'Voir le palmarès',
    },
  };
}
