import { stockage } from '@/lib/adapters';
import { env } from '@/lib/env';

/** Sert les fichiers déposés par l'adaptateur de stockage **local**.
 *
 *  L'adaptateur local écrit dans `.dev/storage` et renvoie une URL
 *  `/dev-media/…` : cette route est ce qui la rend vraie. En production, le
 *  stockage est un bucket et les URL ne passent plus par ici — la route
 *  répond alors 404, plutôt que de laisser croire qu'elle sert quelque chose.
 *
 *  Seuls les fichiers « publics » sont accessibles : les pièces d'identité
 *  vivent dans `.dev/private`, qu'aucune route ne lit (brief §14.2).
 */

const TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
  svg: 'image/svg+xml',
  pdf: 'application/pdf',
};

export async function GET(
  _requete: Request,
  { params }: { params: Promise<{ chemin: string[] }> },
) {
  if (env.STORAGE !== 'local') return new Response('Introuvable', { status: 404 });

  const { chemin } = await params;
  const relatif = chemin.join('/');
  const extension = relatif.split('.').pop()?.toLowerCase() ?? '';
  const type = TYPES[extension];

  // Liste blanche d'extensions : cette route ne sert pas de fichiers
  // arbitraires, et ne devine jamais un type qu'elle ne connaît pas.
  if (!type) return new Response('Type non servi', { status: 404 });

  try {
    const contenu = await stockage.lire(`public:${relatif}`);
    return new Response(new Uint8Array(contenu), {
      headers: {
        'content-type': type,
        // Les noms de fichiers portent un horodatage : une URL donnée ne
        // change jamais de contenu.
        'cache-control': 'public, max-age=31536000, immutable',
        'x-content-type-options': 'nosniff',
      },
    });
  } catch {
    return new Response('Introuvable', { status: 404 });
  }
}
