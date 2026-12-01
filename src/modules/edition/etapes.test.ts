import { describe, expect, it } from 'vitest';
import { etapeCourante, frise, type Etape } from './etapes';

const etape = (code: Etape['code'], ordre: number, modif: Partial<Etape> = {}): Etape => ({
  code,
  nom: code,
  description: null,
  dureeAffichee: null,
  dateDebut: null,
  dateFin: null,
  estActive: true,
  ordre,
  ...modif,
});

const toutes = (): Etape[] => [
  etape('inscription', 1),
  etape('journees_splendide', 2),
  etape('qualification', 3),
  etape('prospection', 4),
  etape('demi_finale', 5, { estActive: false }),
  etape('finale_digitale', 6),
  etape('ceremonie', 7),
];

describe("etape courante", () => {
  it("pendant les votes, c'est la finale digitale", () => {
    expect(etapeCourante(toutes(), 'votes_ouverts')).toBe('finale_digitale');
    expect(etapeCourante(toutes(), 'votes_clos')).toBe('finale_digitale');
  });

  it("aux resultats, c'est la ceremonie", () => {
    expect(etapeCourante(toutes(), 'resultats')).toBe('ceremonie');
  });

  it("une edition archivee pointe sur la ceremonie", () => {
    expect(etapeCourante(toutes(), 'archivee')).toBe('ceremonie');
  });

  it("en pleine competition, les dates l'emportent sur la phase", () => {
    const avecDates = toutes().map((e) =>
      e.code === 'prospection'
        ? { ...e, dateDebut: '2026-11-01', dateFin: '2026-11-20' }
        : e,
    );
    expect(etapeCourante(avecDates, 'competition_en_cours', new Date('2026-11-10'))).toBe(
      'prospection',
    );
  });

  it("sans dates, la competition en cours retombe sur la qualification", () => {
    expect(etapeCourante(toutes(), 'competition_en_cours')).toBe('qualification');
  });

  it("une etape desactivee n'est jamais designee comme courante", () => {
    const sansFinale = toutes().map((e) =>
      e.code === 'finale_digitale' ? { ...e, estActive: false } : e,
    );
    expect(etapeCourante(sansFinale, 'votes_ouverts')).toBe('ceremonie');
  });
});

describe('frise', () => {
  it("masque la demi-finale desactivee", () => {
    expect(frise(toutes(), 'votes_ouverts').map((e) => e.code)).not.toContain('demi_finale');
  });

  it("marque les etapes passees, celle en cours et celles a venir", () => {
    const etats = frise(toutes(), 'votes_ouverts').map((e) => e.etat);
    expect(etats).toEqual(['terminee', 'terminee', 'terminee', 'terminee', 'en_cours', 'a_venir']);
  });

  it("une phase inconnue met toutes les etapes a venir", () => {
    expect(frise(toutes(), 'inconnue').every((e) => e.etat === 'a_venir')).toBe(true);
  });
});
