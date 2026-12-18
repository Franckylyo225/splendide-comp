import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Le budget de performance et les parcours Playwright compilent chacun dans
  // leur propre dossier : sinon ils écrasent le .next du serveur de
  // développement, qui tombe en plein travail.
  distDir: process.env.NEXT_DIST_DIR ?? '.next',
  poweredByHeader: false,
  reactStrictMode: true,
  images: {
    // Budget de la fiche candidate : AVIF d'abord, tailles alignées sur le design (360/720/1080)
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [360, 480, 720, 1080, 1440],
    imageSizes: [96, 160, 240, 320],
    // Les photos déposées depuis le back-office (finalistes, candidates)
    // vivent dans le compartiment public de Supabase Storage en production :
    // sans cette autorisation, next/image refuse l'hôte et la photo ne
    // s'affiche jamais, même une fois correctement déposée et requêtée.
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
    ],
  },
  eslint: { ignoreDuringBuilds: false },
  typescript: { ignoreBuildErrors: false },
};

export default nextConfig;
