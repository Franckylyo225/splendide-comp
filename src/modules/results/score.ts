/** Calcul du classement.
 *
 *  Fonction pure, sans base ni réseau : c'est elle qui décide qui gagne un
 *  million de francs, elle doit donc être lisible et testable à la main.
 *  Méthode du brief §6.6, publiée sur le site avec les résultats :
 *
 *    public_i = votes_i / max(votes de la catégorie)
 *    jury_i   = moyenne pondérée des notes / total possible
 *    ca_i     = ca_i / max(ca de la catégorie)
 *    score_i  = Wp·public_i + Wj·jury_i + Wc·ca_i
 *
 *  La normalisation se fait par le maximum de la catégorie, pas par la somme :
 *  une candidate n'est donc pas pénalisée par le nombre de concurrentes, et la
 *  première de chaque composante vaut exactement 1.
 */

export type Poids = { public: number; jury: number; ca: number };

export type EntreeClassement = {
  participationId: string;
  /** Votes valides comptés à la clôture. */
  votes: number;
  /** Note du jury déjà ramenée entre 0 et 1, ou nulle si personne n'a noté. */
  jurySur1: number | null;
  /** Chiffre d'affaires réalisé en compétition, ou nul si non saisi. */
  caFcfa: number | null;
  /** Date du premier vote reçu : dernier départage. */
  premierVoteLe: Date | null;
};

export type LigneClassement = {
  participationId: string;
  scorePublic: number;
  scoreJury: number;
  scoreCa: number;
  scoreFinal: number;
  rang: number;
  votes: number;
  /** Signalé à l'administration : un grand écart mérite un regard. */
  rangPublic: number;
  rangJury: number;
};

function normaliserParMax(valeurs: (number | null)[]): number[] {
  const max = Math.max(0, ...valeurs.map((v) => v ?? 0));
  // Division par zéro : personne n'a de voix, la composante vaut 0 pour tous.
  if (max === 0) return valeurs.map(() => 0);
  return valeurs.map((v) => (v ?? 0) / max);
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
  poids: Poids,
): LigneClassement[] {
  if (entrees.length === 0) return [];

  const publics = normaliserParMax(entrees.map((e) => e.votes));
  const cas = normaliserParMax(entrees.map((e) => e.caFcfa));
  const jurys = entrees.map((e) => Math.max(0, Math.min(1, e.jurySur1 ?? 0)));

  const rangPublics = rangs(publics);
  const rangJurys = rangs(jurys);

  const lignes = entrees.map((e, i) => ({
    participationId: e.participationId,
    scorePublic: publics[i],
    scoreJury: jurys[i],
    scoreCa: cas[i],
    scoreFinal: poids.public * publics[i] + poids.jury * jurys[i] + poids.ca * cas[i],
    votes: e.votes,
    rangPublic: rangPublics[i],
    rangJury: rangJurys[i],
    premierVoteLe: e.premierVoteLe,
    rang: 0,
  }));

  // Égalité : le jury départage, puis les ventes, puis la date du premier vote
  // reçu (brief §6.6). Le dernier critère est arbitraire mais déterministe, et
  // il est publié : personne ne le découvre le soir de la proclamation.
  lignes.sort((a, b) => {
    if (b.scoreFinal !== a.scoreFinal) return b.scoreFinal - a.scoreFinal;
    if (b.scoreJury !== a.scoreJury) return b.scoreJury - a.scoreJury;
    if (b.scoreCa !== a.scoreCa) return b.scoreCa - a.scoreCa;
    const da = a.premierVoteLe?.getTime() ?? Number.POSITIVE_INFINITY;
    const db = b.premierVoteLe?.getTime() ?? Number.POSITIVE_INFINITY;
    return da - db;
  });

  return lignes.map(({ premierVoteLe: _ignore, ...l }, i) => ({ ...l, rang: i + 1 }));
}

/** Classement du prix décidé à 100 % par le public, toutes catégories
 *  confondues : aucune pondération, le nombre de voix et rien d'autre. */
export function classerVotePublic(entrees: EntreeClassement[]): LigneClassement[] {
  return classerCategorie(entrees, { public: 1, jury: 0, ca: 0 });
}

/** Note du jury d'une finaliste, ramenée entre 0 et 1.
 *  Chaque juré compte pour autant que les autres : on fait la moyenne des
 *  jurés, pas la moyenne des notes, sinon un juré qui a noté plus de critères
 *  pèserait davantage. */
export function noteJurySur1(
  notes: { jureId: string; critereId: string; valeur: number }[],
  criteres: { id: string; poids: number; noteMax: number }[],
): number | null {
  if (notes.length === 0 || criteres.length === 0) return null;

  const totalPossible = criteres.reduce((t, c) => t + c.poids * c.noteMax, 0);
  if (totalPossible === 0) return null;

  const parJure = new Map<string, number>();
  for (const note of notes) {
    const critere = criteres.find((c) => c.id === note.critereId);
    if (!critere) continue;
    parJure.set(note.jureId, (parJure.get(note.jureId) ?? 0) + note.valeur * critere.poids);
  }
  if (parJure.size === 0) return null;

  const moyenne = [...parJure.values()].reduce((t, v) => t + v, 0) / parJure.size;
  return Math.max(0, Math.min(1, moyenne / totalPossible));
}

/** Écart-type des notes des jurés, pour repérer une note aberrante.
 *  Visible de l'administration seule (brief §7.4). */
export function ecartType(valeurs: number[]): number {
  if (valeurs.length < 2) return 0;
  const moyenne = valeurs.reduce((t, v) => t + v, 0) / valeurs.length;
  const variance =
    valeurs.reduce((t, v) => t + (v - moyenne) ** 2, 0) / (valeurs.length - 1);
  return Math.sqrt(variance);
}
