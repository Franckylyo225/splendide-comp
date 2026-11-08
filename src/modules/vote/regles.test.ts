import { describe, expect, it } from 'vitest';
import {
  candidateVotable,
  etatDeLaFiche,
  etatDuCode,
  fenetreOuverte,
  refusAvantEnvoi,
  type ContexteEdition,
  type ContexteParticipation,
} from './regles';

const OUVERTURE = new Date('2027-01-20T00:00:00Z');
const FERMETURE = new Date('2027-02-03T23:59:59Z');
const PENDANT = new Date('2027-01-25T12:00:00Z');

const edition = (modif: Partial<ContexteEdition> = {}): ContexteEdition => ({
  phase: 'votes_ouverts',
  ouverture: OUVERTURE,
  fermeture: FERMETURE,
  ...modif,
});

const finaliste = (modif: Partial<ContexteParticipation> = {}): ContexteParticipation => ({
  statut: 'finaliste',
  publiee: true,
  consentementNomPhoto: true,
  ...modif,
});

describe('fenêtre de vote', () => {
  it('est ouverte pendant la finale', () => {
    expect(fenetreOuverte(edition(), PENDANT)).toBe(true);
  });

  it('est fermée avant l’ouverture, même en phase votes ouverts', () => {
    expect(fenetreOuverte(edition(), new Date('2027-01-19T23:59:00Z'))).toBe(false);
  });

  it('est fermée après la clôture', () => {
    expect(fenetreOuverte(edition(), new Date('2027-02-04T00:00:01Z'))).toBe(false);
  });

  it('est fermée si la phase ne l’est pas, même dans les dates', () => {
    expect(fenetreOuverte(edition({ phase: 'votes_clos' }), PENDANT)).toBe(false);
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
    expect(candidateVotable(finaliste({ consentementNomPhoto: false }))).toBe(false);
  });

  it('refuse une candidate retirée', () => {
    expect(candidateVotable(finaliste({ statut: 'retiree' }))).toBe(false);
  });
});

describe('état de la fiche', () => {
  it('ouvert pendant la finale', () => {
    expect(etatDeLaFiche(edition(), finaliste(), PENDANT)).toBe('ouvert');
  });

  it('déjà voté quand la session le dit', () => {
    expect(etatDeLaFiche(edition(), finaliste(), PENDANT, true)).toBe('deja_vote');
  });

  it('pas encore ouvert avant la date', () => {
    expect(etatDeLaFiche(edition(), finaliste(), new Date('2027-01-10T00:00:00Z'))).toBe(
      'pas_encore_ouvert',
    );
  });

  it('votes clos après la fermeture', () => {
    expect(etatDeLaFiche(edition(), finaliste(), new Date('2027-02-10T00:00:00Z'))).toBe(
      'votes_clos',
    );
  });

  it('votes clos dès que les résultats sont publiés', () => {
    expect(etatDeLaFiche(edition({ phase: 'resultats' }), finaliste(), PENDANT)).toBe('votes_clos');
  });

  it('candidate retirée l’emporte sur tout le reste', () => {
    expect(etatDeLaFiche(edition(), finaliste({ statut: 'retiree' }), PENDANT, true)).toBe(
      'candidate_retiree',
    );
  });
});

describe('contrôles avant envoi d’un code', () => {
  const base = {
    edition: edition(),
    participation: finaliste(),
    maintenant: PENDANT,
    indicatifAutorise: true,
    dejaVoteAujourdhui: false,
    votantBloque: false,
  };

  it('laisse passer un vote légitime', () => {
    expect(refusAvantEnvoi(base)).toBeNull();
  });

  it('refuse avant d’envoyer quoi que ce soit si les votes sont fermés', () => {
    expect(refusAvantEnvoi({ ...base, edition: edition({ phase: 'votes_clos' }) })).toBe(
      'votes_fermes',
    );
  });

  it('refuse un indicatif hors liste — aucun code n’est envoyé, donc rien n’est dépensé', () => {
    expect(refusAvantEnvoi({ ...base, indicatifAutorise: false })).toBe('indicatif_non_autorise');
  });

  it('refuse un second vote du jour avant l’envoi du code', () => {
    expect(refusAvantEnvoi({ ...base, dejaVoteAujourdhui: true })).toBe('deja_vote');
  });

  it('refuse un numéro bloqué', () => {
    expect(refusAvantEnvoi({ ...base, votantBloque: true })).toBe('numero_bloque');
  });

  it('vérifie la fenêtre avant la candidate : une fermeture concerne tout le monde', () => {
    expect(
      refusAvantEnvoi({
        ...base,
        maintenant: new Date('2027-02-10T00:00:00Z'),
        participation: finaliste({ statut: 'retiree' }),
      }),
    ).toBe('hors_fenetre');
  });
});

describe('état du code', () => {
  const demande = { expireLe: new Date('2027-01-25T12:05:00Z'), valideLe: null, tentatives: 0 };

  it('utilisable dans les cinq minutes', () => {
    expect(etatDuCode(demande, 3, PENDANT)).toBe('utilisable');
  });

  it('expiré après', () => {
    expect(etatDuCode(demande, 3, new Date('2027-01-25T12:06:00Z'))).toBe('expire');
  });

  it('déjà consommé : c’est ce qui rend le vote idempotent', () => {
    expect(etatDuCode({ ...demande, valideLe: PENDANT }, 3, PENDANT)).toBe('deja_consomme');
  });

  it('tentatives épuisées au bout de trois essais', () => {
    expect(etatDuCode({ ...demande, tentatives: 3 }, 3, PENDANT)).toBe('tentatives_epuisees');
  });
});
