import { describe, expect, it } from 'vitest';
import { classerCategorie, classerVotePublic, type EntreeClassement } from './score';

const MOITIE = { public: 0.5, jury: 0.5 };

const entree = (
  id: string,
  votes: number,
  note: number | null,
  premierVoteLe: Date | null = null,
): EntreeClassement => ({ participationId: id, votes, noteJurySur20: note, premierVoteLe });

describe('classement d’une catégorie', () => {
  it('la première du vote public obtient 20 × part publique', () => {
    const [premiere] = classerCategorie([entree('a', 500, 20), entree('b', 250, 20)], MOITIE);
    expect(premiere.pointsPublic).toBe(10);
    expect(premiere.pointsJury).toBe(10);
    expect(premiere.scoreFinal).toBe(20);
  });

  it('normalise par le maximum, pas par la somme', () => {
    // Deux finalistes ou vingt, la moitié des voix de la première vaut autant.
    const deux = classerCategorie([entree('a', 100, 0), entree('b', 50, 0)], MOITIE);
    const trois = classerCategorie(
      [entree('a', 100, 0), entree('b', 50, 0), entree('c', 10, 0)],
      MOITIE,
    );
    expect(deux.find((l) => l.participationId === 'b')!.pointsPublic).toBe(5);
    expect(trois.find((l) => l.participationId === 'b')!.pointsPublic).toBe(5);
  });

  it('une note absente vaut zéro, elle n’exclut pas du classement', () => {
    const lignes = classerCategorie([entree('a', 100, null), entree('b', 100, 10)], MOITIE);
    expect(lignes[0].participationId).toBe('b');
    expect(lignes[1].pointsJury).toBe(0);
    expect(lignes[1].noteJurySur20).toBeNull();
  });

  it('respecte les parts quand elles ne sont pas égales', () => {
    const [premiere] = classerCategorie([entree('a', 100, 20)], { public: 0.375, jury: 0.625 });
    expect(premiere.pointsPublic).toBe(7.5);
    expect(premiere.pointsJury).toBe(12.5);
    expect(premiere.scoreFinal).toBe(20);
  });

  it('sans aucun vote, le jury départage seul', () => {
    const lignes = classerCategorie([entree('a', 0, 12), entree('b', 0, 18)], MOITIE);
    expect(lignes[0].participationId).toBe('b');
    expect(lignes[0].pointsPublic).toBe(0);
  });

  it('borne une note aberrante à l’échelle sur 20', () => {
    // La base refuse déjà une note hors échelle ; le calcul ne s'y fie pas.
    const [l] = classerCategorie([entree('a', 0, 99)], MOITIE);
    expect(l.pointsJury).toBe(10);
  });

  it('départage à égalité par le jury, puis par le public, puis par le premier vote', () => {
    // Même score final : 5 + 5 pour les deux.
    const lignes = classerCategorie(
      [
        entree('tard', 100, 10, new Date('2027-01-25T10:00:00Z')),
        entree('tot', 100, 10, new Date('2027-01-20T10:00:00Z')),
      ],
      MOITIE,
    );
    expect(lignes[0].participationId).toBe('tot');
  });

  it('rend une liste vide sur une catégorie vide', () => {
    expect(classerCategorie([], MOITIE)).toEqual([]);
  });

  it('signale l’écart entre le rang public et le rang du jury', () => {
    const lignes = classerCategorie([entree('a', 1000, 2), entree('b', 10, 20)], MOITIE);
    const a = lignes.find((l) => l.participationId === 'a')!;
    expect(a.rangPublic).toBe(1);
    expect(a.rangJury).toBe(2);
  });
});

describe('prix du vote public seul', () => {
  it('ne regarde que les voix', () => {
    const lignes = classerVotePublic([entree('a', 10, 20), entree('b', 100, 0)]);
    expect(lignes[0].participationId).toBe('b');
    expect(lignes[0].scoreFinal).toBe(20);
    expect(lignes[0].pointsJury).toBe(0);
  });
});
