import { describe, expect, it } from 'vitest';
import {
  candidateVotable,
  etatDeLaFiche,
  fenetreOuverte,
  type ContexteEdition,
  type ContexteParticipation,
} from './regles';

const OUVERTURE = new Date('2027-01-20T00:00:00Z');
const FERMETURE = new Date('2027-02-03T23:59:59Z');
const PENDANT = new Date('2027-01-25T12:00:00Z');

const edition = (modif: Partial<ContexteEdition> = {}): ContexteEdition => ({
  estPubliee: true,
  ouvertureVotes: OUVERTURE,
  fermetureVotes: FERMETURE,
  resultatsPubliesLe: null,
  ...modif,
});

const finaliste = (modif: Partial<ContexteParticipation> = {}): ContexteParticipation => ({
  publiee: true,
  consentementNomPhoto: true,
  ...modif,
});

describe('fenêtre de vote', () => {
  it('est ouverte pendant la finale', () => {
    expect(fenetreOuverte(edition(), PENDANT)).toBe(true);
  });

  it('est fermée avant l’ouverture', () => {
    expect(fenetreOuverte(edition(), new Date('2027-01-19T23:59:00Z'))).toBe(false);
  });

  it('est fermée après la clôture', () => {
    expect(fenetreOuverte(edition(), new Date('2027-02-04T00:00:01Z'))).toBe(false);
  });

  it('est fermée si l’édition n’est pas en ligne, même dans les dates', () => {
    expect(fenetreOuverte(edition({ estPubliee: false }), PENDANT)).toBe(false);
  });

  it('est fermée dès que les résultats sont proclamés, même dans les dates', () => {
    // La proclamation est définitive : elle gagne sur la fenêtre.
    expect(
      fenetreOuverte(edition({ resultatsPubliesLe: new Date('2027-01-24T00:00:00Z') }), PENDANT),
    ).toBe(false);
  });

  it('est fermée quand aucune date d’ouverture n’est posée', () => {
    expect(fenetreOuverte(edition({ ouvertureVotes: null }), PENDANT)).toBe(false);
  });

  it('reste ouverte sans date de fermeture', () => {
    // Une édition sans date de fin n'est pas une édition fermée.
    expect(fenetreOuverte(edition({ fermetureVotes: null }), PENDANT)).toBe(true);
  });
});

describe('candidate votable', () => {
  it('accepte une finaliste publiée et consentante', () => {
    expect(candidateVotable(finaliste())).toBe(true);
  });

  it('refuse une candidate non publiée', () => {
    expect(candidateVotable(finaliste({ publiee: false }))).toBe(false);
  });

  it('refuse une candidate sans consentement nom et photo', () => {
    // Sans ce consentement la fiche n'existe pas publiquement : elle ne peut
    // donc pas recevoir de voix.
    expect(candidateVotable(finaliste({ consentementNomPhoto: false }))).toBe(false);
  });
});

describe('état de la fiche', () => {
  it('ouvert pendant la finale', () => {
    expect(etatDeLaFiche(edition(), finaliste(), PENDANT)).toBe('ouvert');
  });

  it('déjà voté quand l’appareil a déjà voté', () => {
    expect(etatDeLaFiche(edition(), finaliste(), PENDANT, true)).toBe('deja_vote');
  });

  it('pas encore ouvert avant la date', () => {
    expect(etatDeLaFiche(edition(), finaliste(), new Date('2027-01-10T00:00:00Z'))).toBe(
      'pas_encore_ouvert',
    );
  });

  it('pas encore ouvert quand l’édition est encore un brouillon', () => {
    expect(etatDeLaFiche(edition({ estPubliee: false }), finaliste(), PENDANT)).toBe(
      'pas_encore_ouvert',
    );
  });

  it('votes clos après la fermeture', () => {
    expect(etatDeLaFiche(edition(), finaliste(), new Date('2027-02-10T00:00:00Z'))).toBe(
      'votes_clos',
    );
  });

  it('votes clos dès que les résultats sont publiés', () => {
    expect(
      etatDeLaFiche(
        edition({ resultatsPubliesLe: new Date('2027-02-10T00:00:00Z') }),
        finaliste(),
        PENDANT,
      ),
    ).toBe('votes_clos');
  });

  it('candidate retirée l’emporte sur tout le reste', () => {
    expect(etatDeLaFiche(edition(), finaliste({ publiee: false }), PENDANT, true)).toBe(
      'candidate_retiree',
    );
  });
});
