import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { env } from '@/lib/env';
import { optionsConnexion } from './connexion';
import * as schema from './schema';

/** Connexion unique, réutilisée entre les rendus en développement.
 *  En production, chaque fonction serverless ouvre son propre pool réduit. */
const global_ = globalThis as unknown as { __sql?: ReturnType<typeof postgres> };

const client =
  global_.__sql ??
  postgres(env.DATABASE_URL, {
    // TLS et requêtes préparées se déduisent de l'URL : base locale, base
    // distante, ou pool en mode transaction (voir ./connexion.ts).
    ...optionsConnexion(env.DATABASE_URL, { max: env.NODE_ENV === 'production' ? 5 : 2 }),
    // Les dates sont raisonnées au fuseau d'Abidjan côté application (lib/format/date).
    types: {},
  });

if (env.NODE_ENV !== 'production') global_.__sql = client;

export const db = drizzle(client, { schema });
export { schema };
