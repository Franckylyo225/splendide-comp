import { describe, expect, it } from 'vitest';
import { MemoryRateLimiter } from './limites';

describe('limitation de débit', () => {
  it('laisse passer exactement le nombre de demandes autorisées', async () => {
    const limiteur = new MemoryRateLimiter();
    const verdicts = [];
    for (let i = 0; i < 7; i++) verdicts.push(await limiteur.consommer('ip:1', 5, 3600));

    // La cinquième demande doit passer : c'est la sixième qui est refusée.
    expect(verdicts.map((v) => v.autorise)).toEqual([true, true, true, true, true, false, false]);
  });

  it('compte séparément deux clés', async () => {
    const limiteur = new MemoryRateLimiter();
    for (let i = 0; i < 5; i++) await limiteur.consommer('ip:1', 5, 3600);
    expect((await limiteur.consommer('ip:2', 5, 3600)).autorise).toBe(true);
  });

  it('annonce le budget restant après consommation', async () => {
    const limiteur = new MemoryRateLimiter();
    expect((await limiteur.consommer('ip:3', 3, 3600)).restant).toBe(2);
    expect((await limiteur.consommer('ip:3', 3, 3600)).restant).toBe(1);
    expect((await limiteur.consommer('ip:3', 3, 3600)).restant).toBe(0);
  });

  it('consulter ne consomme rien', async () => {
    const limiteur = new MemoryRateLimiter();
    await limiteur.consommer('ip:4', 2, 3600);
    expect((await limiteur.consulter('ip:4', 2, 3600)).restant).toBe(1);
    expect((await limiteur.consulter('ip:4', 2, 3600)).restant).toBe(1);
    expect((await limiteur.consommer('ip:4', 2, 3600)).autorise).toBe(true);
  });

  it('libère la fenêtre une fois écoulée', async () => {
    const limiteur = new MemoryRateLimiter();
    for (let i = 0; i < 2; i++) await limiteur.consommer('ip:5', 2, 0);
    expect((await limiteur.consommer('ip:5', 2, 0)).autorise).toBe(true);
  });
});
