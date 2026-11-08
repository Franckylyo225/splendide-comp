import { describe, expect, it } from 'vitest';
import { dateHeure, dateLongue, jourDeVote, prochainMinuitAbidjan } from './date';

describe('jourDeVote', () => {
  it('rend le jour calendaire ivoirien', () => {
    expect(jourDeVote(new Date('2027-01-20T09:00:00Z'))).toBe('2027-01-20');
  });

  it('reste sur le même jour ivoirien pour un votant de la diaspora qui vote à 23 h à Paris', () => {
    // 22 h 00 UTC le 20 janvier = 23 h 00 à Paris, mais encore le 20 à Abidjan
    expect(jourDeVote(new Date('2027-01-20T22:00:00Z'))).toBe('2027-01-20');
  });

  it('bascule au jour suivant à minuit UTC, pas avant', () => {
    expect(jourDeVote(new Date('2027-01-20T23:59:59Z'))).toBe('2027-01-20');
    expect(jourDeVote(new Date('2027-01-21T00:00:00Z'))).toBe('2027-01-21');
  });
});

describe('prochainMinuitAbidjan', () => {
  it('donne le minuit suivant, pour le message « reviens demain »', () => {
    expect(prochainMinuitAbidjan(new Date('2027-01-20T18:30:00Z')).toISOString()).toBe(
      '2027-01-21T00:00:00.000Z',
    );
  });
});

describe('formes lisibles', () => {
  it('écrit la date longue en français', () => {
    expect(dateLongue(new Date('2027-01-20T10:00:00Z'))).toBe('mercredi 20 janvier');
  });

  it('écrit la date et l’heure du règlement', () => {
    expect(dateHeure(new Date('2027-01-20T00:00:00Z'))).toBe('20 janvier 2027 à 00 h 00');
  });
});
