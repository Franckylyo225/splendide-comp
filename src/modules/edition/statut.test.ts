import { describe, expect, it } from 'vitest';
import { statutEdition, votesOuverts, type EtatEdition } from './statut';

const OUVERTURE = new Date('2027-01-20T00:00:00Z');
const FERMETURE = new Date('2027-02-03T23:59:59Z');

const edition = (modif: Partial<EtatEdition> = {}): EtatEdition => ({
  estPubliee: true,
  ouvertureVotes: OUVERTURE,
  fermetureVotes: FERMETURE,
  resultatsPubliesLe: null,
  ...modif,
});

describe('statut déduit des dates', () => {
  it('brouillon tant que l’édition n’est pas en ligne', () => {
    expect(statutEdition(edition({ estPubliee: false }), OUVERTURE)).toBe('brouillon');
  });

  it('brouillon quand aucune fenêtre n’est posée', () => {
    expect(statutEdition(edition({ ouvertureVotes: null }), OUVERTURE)).toBe('brouillon');
  });

  it('votes à venir avant l’ouverture', () => {
    expect(statutEdition(edition(), new Date('2027-01-19T23:59:59Z'))).toBe('votes_a_venir');
  });

  it('votes ouverts dès la seconde de l’ouverture', () => {
    expect(statutEdition(edition(), OUVERTURE)).toBe('votes_ouverts');
  });

  it('votes ouverts jusqu’à la fermeture incluse', () => {
    expect(statutEdition(edition(), FERMETURE)).toBe('votes_ouverts');
  });

  it('votes fermés après la fermeture', () => {
    expect(statutEdition(edition(), new Date('2027-02-04T00:00:00Z'))).toBe('votes_clos');
  });

  it('votes ouverts sans date de fermeture', () => {
    expect(statutEdition(edition({ fermetureVotes: null }), FERMETURE)).toBe('votes_ouverts');
  });

  it('résultats publiés l’emporte sur les dates', () => {
    // La proclamation est manuelle et définitive. C'est aussi ce qui tient lieu
    // d'archivage : l'édition reste au palmarès et plus rien ne la fait bouger.
    const proclamee = edition({ resultatsPubliesLe: new Date('2027-02-10T18:00:00Z') });
    expect(statutEdition(proclamee, new Date('2027-01-25T12:00:00Z'))).toBe('resultats_publies');
  });

  it('les deux premières bascules se font sans intervention', () => {
    // Une seule édition, trois instants, trois statuts : personne n'a rien
    // changé en base entre-temps.
    const e = edition();
    expect(statutEdition(e, new Date('2027-01-01T00:00:00Z'))).toBe('votes_a_venir');
    expect(statutEdition(e, new Date('2027-01-25T00:00:00Z'))).toBe('votes_ouverts');
    expect(statutEdition(e, new Date('2027-02-10T00:00:00Z'))).toBe('votes_clos');
  });
});

describe('votesOuverts', () => {
  it('suit le statut, et rien d’autre', () => {
    expect(votesOuverts(edition(), new Date('2027-01-25T00:00:00Z'))).toBe(true);
    expect(votesOuverts(edition(), new Date('2027-02-10T00:00:00Z'))).toBe(false);
    expect(votesOuverts(edition({ estPubliee: false }), new Date('2027-01-25T00:00:00Z'))).toBe(
      false,
    );
  });
});
