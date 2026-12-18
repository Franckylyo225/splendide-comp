import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Splendide Compétition — la compétition commerciale féminine',
    template: '%s — Splendide Compétition',
  },
  description:
    'Splendide Compétition récompense les meilleures vendeuses de Côte d’Ivoire. Un concours porté par ENTREPRISE GOULI-CO.',
  applicationName: 'Splendide Compétition',
  authors: [{ name: 'ENTREPRISE GOULI-CO', url: 'https://goulico.ci' }],
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0B1A22',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <head>
        {/* Préchargement des deux seules polices présentes dans le LCP.
            Les sous-ensembles latin-ext et les graisses 500/600/700 se chargent à la demande. */}
        <link
          rel="preload"
          href="/fonts/anton-latin-400-normal.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/inter-latin-400-normal.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
