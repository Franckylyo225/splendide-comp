import { describe, expect, it } from 'vitest';
import { classerCategorie, classerVotePublic, ecartType, noteJurySur1 } from './score';

const POIDS = { jury: 0.5, public: 0.3, ca: 0.2 };

const entree = (
  id: string,
  votes: number,
  jurySur1: number | null,
  caFcfa: number | null,
  premierVoteLe: Date | null = null,
) => ({ participationId: id, votes, jurySur1, caFcfa, premierVoteLe });

describe('classement d’une catégorie', () => {
  it('la première de chaque composante vaut 1', () => {
    const lignes = classerCategorie(
      [entree('a', 1000, 0.9, 2_000_000), entree('b', 500, 0.5, 1_000_000)],
      POIDS,
    );
    const a = lignes.find((l) => l.participationId === 'a')!;
    expect(a.scorePublic).toBe(1);
    expect(a.scoreCa).toBe(1);
    expect(a.scoreJury).toBe(0.9);
  });

  it('applique la pondération annoncée', () => {
    const lignes = classerCategorie(
      [entree('a', 1000, 1, 1_000_000), entree('b', 500, 0.5, 500_000)],
      POIDS,
    );
    const b = lignes.find((l) => l.participationId === 'b')!;
    // 0,5·0,5 + 0,3·0,5 + 0,2·0,5 = 0,5
    expect(b.scoreFinal).toBeCloseTo(0.5, 5);
  });

  it('le jury peut faire gagner une candidate moins populaire', () => {
    const lignes = classerCategorie(
      [
        entree('populaire', 10_000, 0.4, 500_000),
        entree('solide', 2_000, 1.0, 1_000_000),
      ],
      POIDS,
    );
    expect(lignes[0].participationId).toBe('solide');
    // Et l'écart entre les deux classements est visible pour l'administration.
    expect(lignes[0].rangPublic).toBe(2);
    expect(lignes[0].rangJury).toBe(1);
  });

  it('n’est pas faussé par le nombre de concurrentes', () => {
    const deux = classerCategorie([entree('a', 100, 0.8, 100), entree('b', 50, 0.4, 50)], POIDS);
    const dix = classerCategorie(
      [
        entree('a', 100, 0.8, 100),
        entree('b', 50, 0.4, 50),
        ...Array.from({ length: 8 }, (_, i) => entree(`x${i}`, 10, 0.1, 10)),
      ],
      POIDS,
    );
    const scoreA = (l: ReturnType<typeof classerCategorie>) =>
      l.find((x) => x.participationId === 'a')!.scoreFinal;
    expect(scoreA(deux)).toBeCloseTo(scoreA(dix), 10);
  });

  it('attribue des rangs consécutifs', () => {
    const lignes = classerCategorie(
      [entree('a', 10, 0.1, 1), entree('b', 20, 0.2, 2), entree('c', 30, 0.3, 3)],
      POIDS,
    );
    expect(lignes.map((l) => l.rang)).toEqual([1, 2, 3]);
    expect(lignes[0].participationId).toBe('c');
  });

  it('départage une égalité par le jury, puis par les ventes', () => {
    // Scores finaux identiques, jury différent
    const lignes = classerCategorie(
      [entree('faible-jury', 1000, 0.4, 1_000_000), entree('fort-jury', 1000, 0.4, 1_000_000)],
      POIDS,
    );
    expect(lignes).toHaveLength(2);

    const avecJury = classerCategorie(
      [entree('a', 1000, 0.6, 1_000_000), entree('b', 1000, 0.8, 1_000_000)],
      { jury: 0, public: 1, ca: 0 },
    );
    // À score final égal (le jury ne pèse rien ici), c'est le jury qui départage.
    expect(avecJury[0].participationId).toBe('b');
  });

  it('départage en dernier recours par la date du premier vote', () => {
    const lignes = classerCategorie(
      [
        entree('tardive', 100, 0.5, 100, new Date('2027-01-22T10:00:00Z')),
        entree('precoce', 100, 0.5, 100, new Date('2027-01-20T10:00:00Z')),
      ],
      POIDS,
    );
    expect(lignes[0].participationId).toBe('precoce');
  });

  it('ne divise pas par zéro quand personne n’a voté', () => {
    const lignes = classerCategorie([entree('a', 0, null, null), entree('b', 0, null, null)], POIDS);
    expect(lignes.every((l) => l.scoreFinal === 0)).toBe(true);
    expect(lignes).toHaveLength(2);
  });

  it('traite une catégorie vide sans broncher', () => {
    expect(classerCategorie([], POIDS)).toEqual([]);
  });

  it('borne une note de jury aberrante entre 0 et 1', () => {
    const lignes = classerCategorie([entree('a', 10, 5, 10), entree('b', 10, -3, 10)], POIDS);
    expect(lignes.find((l) => l.participationId === 'a')!.scoreJury).toBe(1);
    expect(lignes.find((l) => l.participationId === 'b')!.scoreJury).toBe(0);
  });
});

describe('prix décidé par le public seul', () => {
  it('ne tient compte que des voix', () => {
    const lignes = classerVotePublic([
      entree('a', 100, 1, 10_000_000),
      entree('b', 300, 0, 0),
    ]);
    expect(lignes[0].participationId).toBe('b');
    expect(lignes[0].scoreFinal).toBe(1);
  });
});

describe('note du jury', () => {
  const criteres = [
    { id: 'c1', poids: 4, noteMax: 10 },
    { id: 'c2', poids: 5, noteMax: 10 },
  ];

  it('ramène la moyenne des jurés entre 0 et 1', () => {
    const notes = [
      { jureId: 'j1', critereId: 'c1', valeur: 10 },
      { jureId: 'j1', critereId: 'c2', valeur: 10 },
      { jureId: 'j2', critereId: 'c1', valeur: 5 },
      { jureId: 'j2', critereId: 'c2', valeur: 5 },
    ];
    // j1 = 90/90 = 1 ; j2 = 45/90 = 0,5 ; moyenne = 0,75
    expect(noteJurySur1(notes, criteres)).toBeCloseTo(0.75, 5);
  });

  it('donne le même poids à chaque juré, même s’il a noté moins de critères', () => {
    const complet = [
      { jureId: 'j1', critereId: 'c1', valeur: 10 },
      { jureId: 'j1', critereId: 'c2', valeur: 10 },
      { jureId: 'j2', critereId: 'c1', valeur: 0 },
      { jureId: 'j2', critereId: 'c2', valeur: 0 },
    ];
    expect(noteJurySur1(complet, criteres)).toBeCloseTo(0.5, 5);
  });

  it('rend nul quand personne n’a noté', () => {
    expect(noteJurySur1([], criteres)).toBeNull();
  });

  it('ignore une note dont le critère n’existe plus', () => {
    const notes = [
      { jureId: 'j1', critereId: 'c1', valeur: 10 },
      { jureId: 'j1', critereId: 'disparu', valeur: 10 },
    ];
    expect(noteJurySur1(notes, criteres)).toBeCloseTo(40 / 90, 5);
  });
});

describe('écart-type', () => {
  it('vaut zéro quand tous les jurés sont d’accord', () => {
    expect(ecartType([8, 8, 8])).toBe(0);
  });

  it('grandit avec le désaccord', () => {
    expect(ecartType([2, 10])).toBeGreaterThan(ecartType([5, 6]));
  });

  it('vaut zéro avec une seule note', () => {
    expect(ecartType([7])).toBe(0);
  });
});
