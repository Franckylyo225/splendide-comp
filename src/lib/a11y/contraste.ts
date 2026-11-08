/** Calcul des contrastes WCAG 2.1, utilisé par la page /socle et par les tests.
 *  Le design system impose des règles de couleur fondées sur ces ratios
 *  (brief §10.1) : si un token change, le test échoue. */

export type Niveau = 'AAA' | 'AA' | 'AA large' | 'insuffisant';

function canal(v: number): number {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function luminance(hex: string): number {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
}

/** Ratio de contraste entre deux couleurs, de 1 à 21. */
export function contraste(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const clair = Math.max(la, lb);
  const sombre = Math.min(la, lb);
  return (clair + 0.05) / (sombre + 0.05);
}

/** Niveau atteint pour du texte courant (16 px) et pour du texte large (≥ 24 px ou 18,66 px gras). */
export function niveau(ratio: number): Niveau {
  if (ratio >= 7) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  if (ratio >= 3) return 'AA large';
  return 'insuffisant';
}

/** Vrai si la paire convient à du texte courant. */
export function convientAuTexte(premier: string, fond: string): boolean {
  return contraste(premier, fond) >= 4.5;
}
