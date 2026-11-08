import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  images: {
    // Budget de la fiche candidate : AVIF d'abord, tailles alignées sur le design (360/720/1080)
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [360, 480, 720, 1080, 1440],
    imageSizes: [96, 160, 240, 320],
  },
  eslint: { ignoreDuringBuilds: false },
  typescript: { ignoreBuildErrors: false },
};

export default nextConfig;
