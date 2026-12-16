import { z } from 'zod';
import { baseDistante } from '@/db/connexion';

/** Variables d'environnement, validées une fois au démarrage.
 *  Les valeurs par défaut décrivent le poste de développement local : aucun compte
 *  externe n'est nécessaire pour faire tourner le site. En production, chaque
 *  adaptateur bascule sur son implémentation réelle par ces mêmes variables
 *  (voir docs/ARCHITECTURE.md §1). */
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),

  /** URL publique du site, utilisée pour les liens partagés et les aperçus sociaux. */
  APP_URL: z.string().url().default('http://localhost:3000'),

  /** PostgreSQL local par défaut (service Homebrew). */
  DATABASE_URL: z.string().min(1).default('postgres://localhost:5432/splendide_dev'),

  /** Clé de signature des cookies de session (votant, juré, admin). */
  SESSION_SECRET: z.string().min(32).default('secret-de-developpement-local-a-remplacer-32'),

  /** Durée de vie des lectures mises en cache, en secondes. Abaissée en recette
   *  pour que les changements de phase soient visibles immédiatement. */
  CACHE_TTL: z.coerce.number().int().min(1).max(3600).default(60),

  /** Choix des adaptateurs. `console` et `memory` ne contactent aucun service. */
  RATE_LIMITER: z.enum(['memory', 'upstash']).default('memory'),
  CAPTCHA: z.enum(['pass', 'turnstile']).default('pass'),
  /** Clés Turnstile. La clé publique est servie au navigateur, le secret ne
   *  quitte jamais le serveur. Sans elles, `CAPTCHA` reste sur `pass`. */
  TURNSTILE_SITE_KEY: z.string().optional(),
  TURNSTILE_SECRET: z.string().optional(),
  /** `local` écrit dans `.dev/` : commode en développement, inutilisable en
   *  production, où le disque est éphémère. `supabase` dépose dans deux
   *  compartiments du projet Supabase. L'ancienne cible `r2` a été abandonnée
   *  le 16/12/2026 : un seul fournisseur pour la base et les fichiers. */
  STORAGE: z.enum(['local', 'supabase']).default('local'),
  /** `z.string().url()` ne suffit pas : « ttps://projet.supabase.co » est une
   *  URL valide à ses yeux — `ttps` est un schéma comme un autre. Une lettre
   *  déplacée au collage passait donc la validation et ne se voyait qu'au
   *  premier dépôt de fichier, en production. Vécu le 16/12/2026. */
  SUPABASE_URL: z
    .string()
    .url()
    .refine((u) => u.startsWith('https://'), {
      message: 'doit commencer par https:// (vérifiez un caractère déplacé au collage)',
    })
    .optional(),
  SUPABASE_SERVICE_KEY: z.string().optional(),
  SUPABASE_BUCKET_PUBLIC: z.string().default('splendide-public'),
  SUPABASE_BUCKET_PRIVE: z.string().default('splendide-prive'),
  MAILER: z.enum(['console', 'resend']).default('console'),
  ANALYTICS: z.enum(['noop', 'plausible']).default('noop'),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((i) => `  - ${i.path.join('.')} : ${i.message}`)
    .join('\n');
  throw new Error(`Variables d'environnement invalides :\n${details}`);
}

export const env = parsed.data;

/** Une variable manquante doit se voir tout de suite, et se nommer.
 *
 *  `DATABASE_URL` a une valeur par défaut, pour qu'un poste neuf démarre sans
 *  rien configurer. En production, cette commodité se retourne : la variable
 *  oubliée sur la plateforme ne provoque aucune plainte ici, et la panne
 *  ressort quarante lignes plus loin, en pleine génération de page, sous la
 *  forme d'un « ECONNREFUSED 127.0.0.1:5432 » qui ne dit pas ce qui manque.
 *  Vécu le 16/12/2026 sur le premier déploiement.
 *
 *  Le test porte sur l'**absence** de la variable, pas sur son contenu : une
 *  compilation locale de vérification, elle, la reçoit — Next lit `.env.local`
 *  avant d'évaluer ce fichier. */
if (env.NODE_ENV === 'production' && !process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL n'est pas définie. Sur un hébergeur, elle doit l'être pour la " +
      'compilation **et** pour l’exécution : les fiches de vote sont pré-rendues, ' +
      'donc la compilation interroge la base. Voir docs/MISE_EN_LIGNE.md §3.',
  );
}

/** Garde-fous du déploiement.
 *
 *  Le repère n'est pas `NODE_ENV` seul : `next build` le met à `production`
 *  même quand on compile sur son poste pour vérifier que le site compile.
 *  C'est la **base distante** qui signe un vrai déploiement — et le test se
 *  fait sur l'hôte de l'URL, car `includes('localhost')` laissait passer
 *  `127.0.0.1`, ce que le poste de développement utilise justement. */
if (env.NODE_ENV === 'production' && baseDistante(env.DATABASE_URL)) {
  const interdits: string[] = [];
  if (env.SESSION_SECRET.includes('developpement')) interdits.push('SESSION_SECRET');
  // Le disque d'un hébergement sans état est éphémère : une photo déposée
  // depuis le back-office disparaîtrait au déploiement suivant, sans erreur.
  if (env.STORAGE === 'local') interdits.push('STORAGE (mettre supabase)');
  // Chacune nommée séparément : les annoncer ensemble ne disait pas laquelle
  // des deux manquait, et faisait recommencer le déploiement à l'aveugle.
  if (env.STORAGE === 'supabase') {
    if (!env.SUPABASE_URL) interdits.push('SUPABASE_URL');
    if (!env.SUPABASE_SERVICE_KEY) interdits.push('SUPABASE_SERVICE_KEY');
  }
  if (interdits.length > 0) {
    throw new Error(
      `Variables manquantes ou restées à leur valeur de développement : ${interdits.join(', ')}.\n` +
        'À définir dans les variables de la plateforme, en cochant bien ' +
        'l’environnement du déploiement (sur Vercel : Production, et Preview ' +
        'si les branches doivent compiler aussi).\n' +
        `Vues par ce déploiement : ${[
          'DATABASE_URL',
          'SESSION_SECRET',
          'STORAGE',
          'SUPABASE_URL',
          'SUPABASE_SERVICE_KEY',
          'APP_URL',
        ]
          .map((n) => `${n}=${process.env[n] ? 'définie' : 'ABSENTE'}`)
          .join(', ')}.`,
    );
  }
}
