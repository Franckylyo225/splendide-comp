import { headers } from 'next/headers';

/** Extraction des éléments de contexte d'une requête, au même endroit pour les
 *  routes JSON et pour les formulaires sans JavaScript. */
export async function contexteRequete(url?: URL) {
  const h = await headers();
  return {
    ip: h.get('x-forwarded-for') ?? h.get('x-real-ip'),
    empreinte: empreinteLegere(h.get('user-agent'), h.get('accept-language')),
    source: url?.searchParams.get('src') ?? null,
  };
}

/** Empreinte volontairement grossière : user-agent et langue, rien qui
 *  identifie une personne. Elle sert à repérer une ferme de clics, pas à
 *  suivre quelqu'un (brief §6.7). */
export function empreinteLegere(userAgent: string | null, langue: string | null): string | null {
  if (!userAgent) return null;
  const base = `${userAgent}|${langue ?? ''}`;
  let h = 0;
  for (let i = 0; i < base.length; i++) {
    h = (h * 31 + base.charCodeAt(i)) | 0;
  }
  return Math.abs(h).toString(36);
}
