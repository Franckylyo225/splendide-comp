import { afterEach, describe, expect, it, vi } from 'vitest';
import { SupabaseStorage } from './stockage';

const BASE = 'https://abcdef.supabase.co';
const CLE = 'cle-de-service';

function stockage() {
  return new SupabaseStorage(BASE, CLE, { public: 'pub', prive: 'priv' });
}

/** Remplace fetch et retient les appels : aucun octet ne sort d'ici. */
function simuler(reponse: Partial<Response> & { ok: boolean; status: number }) {
  const appels: { url: string; init?: RequestInit }[] = [];
  vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
    appels.push({ url, init });
    return Promise.resolve({
      text: () => Promise.resolve(''),
      arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)),
      ...reponse,
    } as Response);
  });
  return appels;
}

afterEach(() => vi.unstubAllGlobals());

describe('stockage Supabase', () => {
  it('refuse de se construire sans clé', () => {
    expect(() => new SupabaseStorage(BASE, '', { public: 'pub', prive: 'priv' })).toThrow(
      /SUPABASE_SERVICE_KEY/,
    );
  });

  it('dépose un fichier public et rend une URL lisible sans clé', async () => {
    const appels = simuler({ ok: true, status: 200 });
    const r = await stockage().enregistrer('partenaires/mtn.png', Buffer.from('x'), {
      visibilite: 'public',
      typeMime: 'image/png',
    });

    expect(appels[0].url).toBe(`${BASE}/storage/v1/object/pub/partenaires/mtn.png`);
    expect(appels[0].init?.method).toBe('POST');
    expect(r.reference).toBe('public:partenaires/mtn.png');
    // L'URL publique passe par /object/public/ : le navigateur n'a aucune clé.
    expect(r.url).toBe(`${BASE}/storage/v1/object/public/pub/partenaires/mtn.png`);
    expect(r.url).not.toContain(CLE);
  });

  it("ne rend aucune URL pour une pièce d'identité, et la range à part", async () => {
    const appels = simuler({ ok: true, status: 200 });
    const r = await stockage().enregistrer('pieces/cni.jpg', Buffer.from('x'), {
      visibilite: 'prive',
      typeMime: 'image/jpeg',
    });

    expect(appels[0].url).toContain('/object/priv/');
    expect(r.url).toBeUndefined();
  });

  it('signale un dépôt refusé au lieu de laisser croire au succès', async () => {
    simuler({ ok: false, status: 413 });
    await expect(
      stockage().enregistrer('p/x.png', Buffer.from('x'), {
        visibilite: 'public',
        typeMime: 'image/png',
      }),
    ).rejects.toThrow(/413/);
  });

  it('refuse un chemin qui remonte d’un cran', async () => {
    simuler({ ok: true, status: 200 });
    await expect(
      stockage().enregistrer('../../etc/passwd', Buffer.from('x'), {
        visibilite: 'public',
        typeMime: 'image/png',
      }),
    ).rejects.toThrow(/refusé/);
  });

  it('relit un fichier avec la clé de service', async () => {
    const appels = simuler({ ok: true, status: 200 });
    await stockage().lire('public:partenaires/mtn.png');
    expect(appels[0].url).toBe(`${BASE}/storage/v1/object/pub/partenaires/mtn.png`);
    expect((appels[0].init?.headers as Record<string, string>).authorization).toBe(`Bearer ${CLE}`);
  });

  it('tient un fichier déjà absent pour supprimé', async () => {
    simuler({ ok: false, status: 404 });
    await expect(stockage().supprimer('public:p/parti.png')).resolves.toBeUndefined();
  });

  it('signale en revanche une suppression refusée', async () => {
    simuler({ ok: false, status: 403 });
    await expect(stockage().supprimer('public:p/x.png')).rejects.toThrow(/403/);
  });
});
