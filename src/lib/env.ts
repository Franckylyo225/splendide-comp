import { z } from 'zod';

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

  /** Sel du hachage des numéros de téléphone (HMAC). Jamais commité, jamais changé
   *  en cours d'édition : le changer rendrait tous les votes existants non comparables. */
  PHONE_HASH_SECRET: z.string().min(16).default('sel-de-developpement-local-a-remplacer'),

  /** Clé de signature des cookies de session (votant, juré, admin). */
  SESSION_SECRET: z.string().min(32).default('secret-de-developpement-local-a-remplacer-32'),

  /** Durée de vie des lectures mises en cache, en secondes. Abaissée en recette
   *  pour que les changements de phase soient visibles immédiatement. */
  CACHE_TTL: z.coerce.number().int().min(1).max(3600).default(60),

  /** Choix des adaptateurs. `console` et `memory` ne contactent aucun service. */
  OTP_SENDER: z.enum(['console', 'whatsapp']).default('console'),
  RATE_LIMITER: z.enum(['memory', 'upstash']).default('memory'),
  CAPTCHA: z.enum(['pass', 'turnstile']).default('pass'),
  STORAGE: z.enum(['local', 'r2']).default('local'),
  MAILER: z.enum(['console', 'resend']).default('console'),
  ANALYTICS: z.enum(['noop', 'plausible']).default('noop'),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues.map((i) => `  - ${i.path.join('.')} : ${i.message}`).join('\n');
  throw new Error(`Variables d'environnement invalides :\n${details}`);
}

export const env = parsed.data;

/** En production, aucune valeur de développement ne doit subsister. */
if (env.NODE_ENV === 'production') {
  const interdits: string[] = [];
  if (env.PHONE_HASH_SECRET.includes('developpement')) interdits.push('PHONE_HASH_SECRET');
  if (env.SESSION_SECRET.includes('developpement')) interdits.push('SESSION_SECRET');
  if (env.DATABASE_URL.includes('localhost')) interdits.push('DATABASE_URL');
  if (interdits.length > 0) {
    throw new Error(
      `Valeurs de développement détectées en production : ${interdits.join(', ')}. ` +
        'Définissez-les dans les variables de la plateforme.',
    );
  }
}
