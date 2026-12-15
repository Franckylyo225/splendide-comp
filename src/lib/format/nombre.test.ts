import { describe, expect, it } from 'vitest';
import { formatNombre, formatVoix } from './nombre';

const INSECABLE = ' ';

describe('formatNombre', () => {
  it('groupe par milliers avec une espace insécable', () => {
    expect(formatNombre(1248)).toBe(`1${INSECABLE}248`);
    expect(formatNombre(1_000_000)).toBe(`1${INSECABLE}000${INSECABLE}000`);
  });

  it('laisse les petits nombres intacts', () => {
    expect(formatNombre(0)).toBe('0');
    expect(formatNombre(999)).toBe('999');
  });

  it("n'abrège jamais", () => {
    // Un compteur de voix doit rester lisible au vote près : quelqu'un qui
    // vient vérifier sa propre voix ne la verrait pas dans « 1,2 k ».
    expect(formatNombre(1200)).not.toContain('k');
    expect(formatNombre(1_500_000)).not.toContain('M');
  });
});

describe('formatVoix', () => {
  it('écrit le mot, invariable', () => {
    expect(formatVoix(1)).toBe('1 voix');
    expect(formatVoix(248)).toBe('248 voix');
  });
});
