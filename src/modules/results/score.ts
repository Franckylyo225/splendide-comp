/** Calcul du classement.
 *
 *  Fonction pure, sans base ni réseau : c'est elle qui décide qui gagne un
 *  million de francs, elle doit donc être lisible et vérifiable à la main.
 *
 *  La méthode, publiée sur le site avec les résultats :
 *
 *    public_i = votes_i / votes de la 1re de la catégorie × 20 × part publique
 *    jury_i   = note du jury sur 20 × part du jury
 *    score_i  = public_i + jury_i
 *
 *  Deux composantes, pas trois : le chiffre d'affaires ne pèse plus dans le
 *  classement. Les éditions déjà proclamées gardent le leur, figé dans
 *  `resultats` — on ne recalcule jamais un palmarès publié.
 *
 *  La normalisation se fait par le **maximum** de la catégorie, pas par la
 *  somme : une finaliste n'est donc pas pénalisée par le nombre de ses
 *  concurrentes, et la première du vote public vaut exactement 20 × part
 *  publique. Les deux parts faisant 1, le score final est sur 20.
 */

export type Parts = { public: number; jury: number };

export type EntreeClassement = {
  participationId: string;
  /** Votes valides comptés à la clôture. */
  votes: number;
  /** Note du jury sur 20, ou nulle si personne ne l'a encore saisie. */
  noteJurySur20: number | null;
  /** Date du premier vote reçu : dernier départage. */
  premierVoteLe: Date | null;
};

export type LigneClassement = {
  participationId: string;
  /** Les deux composantes, sur 20 et déjà pondérées : c'est ce que l'écran
   *  affiche, pour que le total se vérifie de tête. */
  pointsPublic: number;
  pointsJury: number;
  scoreFinal: number;
  rang: number;
  votes: number;
  noteJurySur20: number | null;
  /** Signalé à l'administration : un grand écart mérite un regard. */
  rangPublic: number;
  rangJury: number;
};

function arrondir(valeur: number): number {
  return Math.round(valeur * 1000) / 1000;
}

function rangs(valeurs: number[]): number[] {
  const ordonnes = valeurs.map((v, i) => ({ v, i })).sort((a, b) => b.v - a.v);
  const resultat = new Array<number>(valeurs.length);
  ordonnes.forEach((e, position) => {
    resultat[e.i] = position + 1;
  });
  return resultat;
}

/** Classement d'une catégorie. Les entrées doivent déjà être filtrées par
 *  catégorie : la normalisation n'a de sens qu'à l'intérieur de l'une d'elles. */
export function classerCategorie(
  entrees: EntreeClassement[],
  parts: Parts,
): LigneClassement[] {
  if (entrees.length === 0) return [];

  const meilleur = Math.max(0, ...entrees.map((e) => e.votes));

  const publics = entrees.map((e) =>
    // Division par zéro : personne n'a de voix, la composante vaut 0 pour
    // toutes. Le jury départage alors seul, ce qui est le comportement voulu.
    meilleur === 0 ? 0 : arrondir((e.votes / meilleur) * 20 * parts.public),
  );
  const jurys = entrees.map((e) =>
    arrondir(Math.max(0, Math.min(20, e.noteJurySur20 ?? 0)) * parts.jury),
  );

  const rangPublics = rangs(publics);
  const rangJurys = rangs(jurys);

  const lignes = entrees.map((e, i) => ({
    participationId: e.participationId,
    pointsPublic: publics[i],
    pointsJury: jurys[i],
    scoreFinal: arrondir(publics[i] + jurys[i]),
    votes: e.votes,
    noteJurySur20: e.noteJurySur20,
    rangPublic: rangPublics[i],
    rangJury: rangJurys[i],
    premierVoteLe: e.premierVoteLe,
    rang: 0,
  }));

  // Égalité : le jury départage, puis le vote du public, puis la date du
  // premier vote reçu. Le dernier critère est arbitraire mais déterministe, et
  // il est publié : personne ne le découvre le soir de la proclamation.
  lignes.sort((a, b) => {
    if (b.scoreFinal !== a.scoreFinal) return b.scoreFinal - a.scoreFinal;
    if (b.pointsJury !== a.pointsJury) return b.pointsJury - a.pointsJury;
    if (b.pointsPublic !== a.pointsPublic) return b.pointsPublic - a.pointsPublic;
    const da = a.premierVoteLe?.getTime() ?? Number.POSITIVE_INFINITY;
    const db = b.premierVoteLe?.getTime() ?? Number.POSITIVE_INFINITY;
    return da - db;
  });

  return lignes.map(({ premierVoteLe: _ignore, ...l }, i) => ({ ...l, rang: i + 1 }));
}

/** Classement du prix décidé à 100 % par le public, toutes catégories
 *  confondues : aucune pondération, le nombre de voix et rien d'autre. */
export function classerVotePublic(entrees: EntreeClassement[]): LigneClassement[] {
  return classerCategorie(entrees, { public: 1, jury: 0 });
}
