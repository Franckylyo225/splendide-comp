/** Les vues du diaporama d'accueil : une photo, une phrase.
 *
 *  Pourquoi ici et pas en base, contrairement aux textes de phase. Ces quatre
 *  phrases ne varient ni d'une édition à l'autre ni d'une phase à l'autre :
 *  ce sont les messages du Programme Splendide (brief §5.2), un par idée —
 *  l'autonomie, le revenu propre, les deux catégories, ce que la compétition
 *  juge vraiment. Aucune ne reprend mot pour mot les deux citations déjà
 *  publiées sur l'accueil et sur « Le concept » : les relire ici ferait du
 *  bandeau un écho, pas une entrée en matière. Et
 *  surtout, aucun écran du back-office n'édite la table `contenus` : la
 *  migration 0014 a dû réparer une FAQ qui avait promis pendant un mois un
 *  code WhatsApp disparu, précisément parce qu'un texte rangé en base sans
 *  écran pour le relire vieillit sans que personne le voie. Tant que cet
 *  écran n'existe pas, le code est l'endroit honnête.
 *
 *  Chaque photo est servie telle quelle depuis `public/accueil/bandeau/`,
 *  préparée par `scripts/preparer-images.mjs` (1600 px, 3/2, WebP).
 */
export type VueBandeau = {
  /** Chemin de la photo, dans `public/`. */
  src: string;
  /** Description de la photo. Vide : la vue n'ajoute rien à la première. */
  alt: string;
  /** Point de visée (`object-position`) : où se tient la commerçante dans la
   *  photo. Sur un téléphone, le bandeau est deux fois plus haut que large et
   *  ne garde qu'un tiers de la largeur : visé au milieu, il ne montrerait
   *  qu'un bout d'étal. */
  cadrage: string;
  /** La phrase forte, affichée en même temps que la photo. */
  phrase: string;
};

export const VUES_BANDEAU: VueBandeau[] = [
  {
    src: '/accueil/bandeau/1-marche.webp',
    cadrage: '57% 34%',
    alt: 'Des commerçantes ivoiriennes dans leur commerce. Ici, une vendeuse lève les poings devant son étal de fruits, au marché.',
    phrase: 'Elles ne demandent rien. Elles vendent.',
  },
  {
    src: '/accueil/bandeau/2-epicerie.webp',
    cadrage: '72% 38%',
    alt: '',
    phrase: 'Un commerce à soi, c’est un revenu à soi.',
  },
  {
    src: '/accueil/bandeau/3-boulangerie.webp',
    cadrage: '68% 42%',
    alt: '',
    phrase: 'Avec ou sans diplôme, le talent se prouve au marché.',
  },
  {
    src: '/accueil/bandeau/4-boutique.webp',
    cadrage: '72% 32%',
    alt: '',
    phrase: 'Ici, on ne juge pas un visage. On juge un savoir-faire.',
  },
];

/** Durée d'affichage d'une vue, en secondes. Assez long pour lire la phrase
 *  à voix basse, assez court pour que les quatre passent avant qu'on défile. */
export const TOUR_BANDEAU = 7;
