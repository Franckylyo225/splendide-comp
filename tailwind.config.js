/** Configuration Tailwind — Splendide Compétition.
 *  Le thème vient entièrement du preset fourni par le dossier de design,
 *  qui pointe vers les variables CSS de design/tokens/tokens.css.
 *  Ne pas redéfinir ici une couleur ou une taille : elles vivent dans les tokens.
 */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  presets: [require('./design/tokens/tailwind.preset.js')],
  theme: {
    extend: {
      spacing: {
        's-1': 'var(--s-1)', 's-2': 'var(--s-2)', 's-3': 'var(--s-3)', 's-4': 'var(--s-4)',
        's-5': 'var(--s-5)', 's-6': 'var(--s-6)', 's-7': 'var(--s-7)', 's-8': 'var(--s-8)',
        's-10': 'var(--s-10)', 's-12': 'var(--s-12)', 's-14': 'var(--s-14)', 's-16': 'var(--s-16)',
        's-20': 'var(--s-20)', 's-24': 'var(--s-24)', 's-28': 'var(--s-28)',
      },
      transitionDuration: {
        rapide: 'var(--duree-rapide)',
        normale: 'var(--duree-normale)',
        vote: 'var(--duree-vote)',
      },
    },
  },
  plugins: [],
};
