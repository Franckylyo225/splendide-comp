/** Preset Tailwind CSS (v3) — Splendide Compétition.
 *  Usage : tailwind.config.js → presets: [require('./design/tokens/tailwind.preset.js')]
 *  Les couleurs pointent vers les variables CSS de tokens.css (à importer dans globals.css).
 */
module.exports = {
  theme: {
    extend: {
      colors: {
        rose: { 50: 'var(--rose-50)', 300: 'var(--rose-300)', 500: 'var(--rose-500)', 600: 'var(--rose-600)', 700: 'var(--rose-700)' },
        nuit: { 950: 'var(--nuit-950)', 900: 'var(--nuit-900)', 800: 'var(--nuit-800)', 700: 'var(--nuit-700)', 600: 'var(--nuit-600)' },
        noir: 'var(--noir)',
        encre2: 'var(--encre-2)',
        gris: { 50: 'var(--gris-50)', 100: 'var(--gris-100)', 200: 'var(--gris-200)', 300: 'var(--gris-300)', 400: 'var(--gris-400)', 500: 'var(--gris-500)', 600: 'var(--gris-600)' },
        wa: 'var(--vert-wa)',
        succes: { 50: 'var(--succes-50)', DEFAULT: 'var(--succes)', 900: 'var(--succes-900)' },
        alerte: { 50: 'var(--alerte-50)', DEFAULT: 'var(--alerte)', 900: 'var(--alerte-900)' },
        avert: { 50: 'var(--avert-50)', 500: 'var(--avert-500)', 600: 'var(--avert-600)', 900: 'var(--avert-900)' },
      },
      fontFamily: {
        display: ['Anton', 'Impact', 'Arial Narrow', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      fontSize: {
        'display-xl': ['var(--fs-display-xl)', { lineHeight: '0.95' }],
        'display-l': ['var(--fs-display-l)', { lineHeight: '1' }],
        'display-m': ['var(--fs-display-m)', { lineHeight: '1' }],
        'display-s': ['var(--fs-display-s)', { lineHeight: '1.05' }],
        'corps-l': ['18px', { lineHeight: '1.55' }],
        'corps-m': ['16px', { lineHeight: '1.55' }],
        petit: ['14px', { lineHeight: '1.45' }],
        micro: ['12px', { lineHeight: '1.4' }],
      },
      borderRadius: { champ: '8px', bloc: '12px', pilule: '999px' },
      boxShadow: { modale: 'var(--ombre-modale)', collante: 'var(--ombre-barre-collante)' },
      maxWidth: { contenu: '1248px', texte: '720px' },
      minHeight: { cible: '44px', 'cible-candidate': '48px', vote: '56px' },
      screens: { xs: '480px', sm: '768px', md: '1024px', lg: '1280px' },
      transitionTimingFunction: { splendide: 'ease-out' },
    },
  },
};
