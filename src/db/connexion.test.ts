import { describe, expect, it } from 'vitest';
import { optionsConnexion } from './connexion';

describe('options de connexion', () => {
  it('ne chiffre pas une base locale', () => {
    expect(optionsConnexion('postgres://u:p@127.0.0.1:5432/splendide_dev').ssl).toBeUndefined();
    expect(optionsConnexion('postgres://localhost:5432/splendide_dev').ssl).toBeUndefined();
  });

  it('exige TLS dès que la base est ailleurs', () => {
    expect(optionsConnexion('postgres://u:p@db.projet.supabase.co:5432/postgres').ssl).toBe(
      'require',
    );
  });

  it('coupe les requêtes préparées sur le pool en mode transaction', () => {
    // Le port 6543 de Supabase rend la connexion à chaque transaction : une
    // requête préparée n'y survit pas, et le site tombe par intermittence.
    const o = optionsConnexion('postgres://u:p@aws-0-eu-west-3.pooler.supabase.com:6543/postgres');
    expect(o.prepare).toBe(false);
    expect(o.ssl).toBe('require');
  });

  it('les garde sur le pool en mode session', () => {
    const o = optionsConnexion('postgres://u:p@aws-0-eu-west-3.pooler.supabase.com:5432/postgres');
    expect(o.prepare).toBeUndefined();
  });

  it('reconnaît aussi le drapeau pgbouncer', () => {
    expect(
      optionsConnexion('postgres://u:p@ailleurs.example:5432/postgres?pgbouncer=true').prepare,
    ).toBe(false);
  });

  it('ne devine rien d’une chaîne illisible', () => {
    expect(optionsConnexion('pas-une-url')).toEqual({ max: 5 });
  });
});
