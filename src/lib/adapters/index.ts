/** Sélection des implémentations selon l'environnement.
 *  C'est le seul endroit du projet où l'on décide « réel » ou « local ». */
import { env } from '@/lib/env';
import { AlwaysPassCaptcha, TurnstileCaptcha } from './captcha';
import { ConsoleMailer } from './courriel';
import { HorlogeSysteme } from './horloge';
import { MemoryRateLimiter } from './limites';
import { NoopAnalytics } from './mesure';
import { LocalFileStorage, SupabaseStorage } from './stockage';
import type { Analytics, CaptchaVerifier, Clock, FileStorage, Mailer, RateLimiter } from './ports';

function pasEncore(nom: string, variable: string): never {
  throw new Error(
    `L'adaptateur « ${nom} » n'est pas encore implémenté (lot 9, mise en ligne). ` +
      `Laissez ${variable} sur sa valeur locale pour l'instant.`,
  );
}

export const rateLimiter: RateLimiter =
  env.RATE_LIMITER === 'memory' ? new MemoryRateLimiter() : pasEncore('upstash', 'RATE_LIMITER');

export const captcha: CaptchaVerifier =
  env.CAPTCHA === 'pass'
    ? new AlwaysPassCaptcha()
    : new TurnstileCaptcha(env.TURNSTILE_SECRET ?? '');

export const stockage: FileStorage =
  env.STORAGE === 'local'
    ? new LocalFileStorage()
    : new SupabaseStorage(env.SUPABASE_URL ?? '', env.SUPABASE_SERVICE_KEY ?? '', {
        public: env.SUPABASE_BUCKET_PUBLIC,
        prive: env.SUPABASE_BUCKET_PRIVE,
      });

export const mailer: Mailer =
  env.MAILER === 'console' ? new ConsoleMailer() : pasEncore('resend', 'MAILER');

export const analytics: Analytics =
  env.ANALYTICS === 'noop' ? new NoopAnalytics() : pasEncore('plausible', 'ANALYTICS');

export const horloge: Clock = new HorlogeSysteme();

export * from './ports';
