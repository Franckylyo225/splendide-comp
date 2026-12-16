import { afterEach, describe, expect, it, vi } from 'vitest';

/** Les garde-fous du déploiement sont la dernière barrière avant une mise en
 *  ligne qui perdrait des fichiers en silence. Chaque cas recharge le module :
 *  `env.ts` lit `process.env` une seule fois, à l'importation. */
const DISTANTE = 'postgres://splendide_app:x@aws-0-eu-west-3.pooler.supabase.com:6543/postgres';
const LOCALE = 'postgres://splendide_app:x@127.0.0.1:5432/splendide_dev';
const SECRET = 'un-secret-de-production-de-plus-de-32-caracteres';

/** Les cas partent d'un environnement nu : `.env.local` est chargé par le
 *  poste de développement, et une clé Supabase qui traîne satisferait le
 *  garde-fou qu'on cherche justement à voir échouer. */
const A_EFFACER = [
  'SUPABASE_URL',
  'SUPABASE_SERVICE_KEY',
  'STORAGE',
  'SESSION_SECRET',
  'DATABASE_URL',
] as const;

async function charger(variables: Record<string, string>) {
  vi.resetModules();
  for (const cle of A_EFFACER) vi.stubEnv(cle, undefined);
  for (const [cle, valeur] of Object.entries(variables)) vi.stubEnv(cle, valeur);
  return import('./env');
}

afterEach(() => vi.unstubAllEnvs());

describe('garde-fous du déploiement', () => {
  it('nomme DATABASE_URL quand la plateforme l’a oubliée', async () => {
    // Sans ce garde-fou, le schéma retombe sur la base locale et la panne
    // ressort en pleine génération de page, en « ECONNREFUSED 127.0.0.1:5432 ».
    await expect(charger({ NODE_ENV: 'production', SESSION_SECRET: SECRET })).rejects.toThrow(
      /DATABASE_URL n'est pas définie/,
    );
  });

  it('refuse un déploiement qui écrirait les fichiers sur le disque', async () => {
    await expect(
      charger({
        NODE_ENV: 'production',
        DATABASE_URL: DISTANTE,
        SESSION_SECRET: SECRET,
        STORAGE: 'local',
      }),
    ).rejects.toThrow(/STORAGE/);
  });

  it('refuse un stockage Supabase sans ses clés', async () => {
    await expect(
      charger({
        NODE_ENV: 'production',
        DATABASE_URL: DISTANTE,
        SESSION_SECRET: SECRET,
        STORAGE: 'supabase',
      }),
    ).rejects.toThrow(/SUPABASE_URL/);
  });

  it('nomme séparément celle des deux clés qui manque', async () => {
    // Annoncées ensemble, elles faisaient recommencer le déploiement à l'aveugle.
    const essai = charger({
      NODE_ENV: 'production',
      DATABASE_URL: DISTANTE,
      SESSION_SECRET: SECRET,
      STORAGE: 'supabase',
      SUPABASE_URL: 'https://projet.supabase.co',
    });
    await expect(essai).rejects.toThrow(/SUPABASE_SERVICE_KEY/);
    await expect(essai).rejects.not.toThrow(/SUPABASE_URL,/);
  });

  it('refuse le secret de session du poste de développement', async () => {
    await expect(
      charger({
        NODE_ENV: 'production',
        DATABASE_URL: DISTANTE,
        SESSION_SECRET: 'secret-de-developpement-local-a-remplacer-32',
        STORAGE: 'supabase',
        SUPABASE_URL: 'https://projet.supabase.co',
        SUPABASE_SERVICE_KEY: 'cle',
      }),
    ).rejects.toThrow(/SESSION_SECRET/);
  });

  it('refuse une SUPABASE_URL dont une lettre a glissé', async () => {
    await expect(
      charger({
        NODE_ENV: 'production',
        DATABASE_URL: DISTANTE,
        SESSION_SECRET: SECRET,
        STORAGE: 'supabase',
        SUPABASE_URL: 'ttps://projet.supabase.coh',
        SUPABASE_SERVICE_KEY: 'cle',
      }),
    ).rejects.toThrow(/https:\/\//);
  });

  it('accepte un déploiement complet', async () => {
    const { env } = await charger({
      NODE_ENV: 'production',
      DATABASE_URL: DISTANTE,
      SESSION_SECRET: SECRET,
      STORAGE: 'supabase',
      SUPABASE_URL: 'https://projet.supabase.co',
      SUPABASE_SERVICE_KEY: 'cle',
    });
    expect(env.STORAGE).toBe('supabase');
    expect(env.SUPABASE_BUCKET_PUBLIC).toBe('splendide-public');
  });

  it('laisse compiler sur le poste local, où `next build` met pourtant NODE_ENV à production', async () => {
    const { env } = await charger({
      NODE_ENV: 'production',
      DATABASE_URL: LOCALE,
      SESSION_SECRET: 'secret-de-developpement-local-a-remplacer-32',
      STORAGE: 'local',
    });
    expect(env.STORAGE).toBe('local');
  });
});
