import { dirname } from 'path';
import { fileURLToPath } from 'url';
import { FlatCompat } from '@eslint/eslintrc';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({ baseDirectory: __dirname });

const eslintConfig = [
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  {
    // Les fichiers de configuration sont en CommonJS (Tailwind lit le preset par require)
    files: ['*.config.js', 'tailwind.config.js'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    rules: {
      // Le métier ne doit pas importer React : règle vérifiée par scripts/verif-adapters.ts
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    ignores: [
      'node_modules/**',
      // Tout dossier de compilation : le budget, les parcours et la
      // compilation de vérification en ouvrent chacun un, et un seul oublié
      // noie la sortie du lint sous des milliers d'erreurs de code généré.
      '.next*/**',
      '.dev/**',
      'out/**',
      'build/**',
      'next-env.d.ts',
      // Dossier de design en lecture seule : maquettes et HTML générés, jamais lintés
      'design/**',
      'splendide-competition-design/**',
    ],
  },
];

export default eslintConfig;
