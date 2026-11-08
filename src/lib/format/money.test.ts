import { describe, expect, it } from 'vitest';
import { formatFcfa, formatFcfaCompact } from './money';

const I = ' ';

describe('formatFcfa', () => {
  it('écrit le million en entier avec des espaces insécables', () => {
    expect(formatFcfa(1_000_000)).toBe(`1${I}000${I}000${I}FCFA`);
  });

  it('ne met pas de séparateur sous mille', () => {
    expect(formatFcfa(500)).toBe(`500${I}FCFA`);
  });

  it('peut omettre l’unité', () => {
    expect(formatFcfa(60_000, { unite: false })).toBe(`60${I}000`);
  });

  it('n’utilise jamais d’espace sécable', () => {
    expect(formatFcfa(1_320_500)).not.toContain(' ');
  });
});

describe('formatFcfaCompact', () => {
  it('abrège les millions avec une décimale si besoin', () => {
    expect(formatFcfaCompact(5_500_000)).toBe(`5,5${I}M${I}FCFA`);
  });

  it('n’ajoute pas de décimale inutile', () => {
    expect(formatFcfaCompact(7_000_000)).toBe(`7${I}M${I}FCFA`);
  });
});
