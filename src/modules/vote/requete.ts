import { headers } from 'next/headers';
import { ENTETE_APPAREIL, ENTETE_APPAREIL_CONNU } from './appareil';

/** Extraction des éléments de contexte d'une requête, au même endroit pour les
 *  routes JSON et pour les formulaires sans JavaScript.
 *
 *  `appareil` vient de l'en-tête que le middleware écrase à chaque requête, et
 *  non d'un en-tête du client : c'est ce qui en fait une identité et non une
 *  déclaration. Il est nul seulement si le middleware n'est pas passé — ce qui
 *  ne devrait jamais arriver, et qui fait refuser le vote plutôt que de le
 *  laisser sans clé d'unicité. */
export async function contexteRequete(url?: URL) {
  const h = await headers();
  return {
    appareil: h.get(ENTETE_APPAREIL),
    /** Vrai quand le client a présenté son cookie. Faux quand le middleware
     *  vient de fabriquer l'appareil, faute de cookie. */
    appareilConnu: h.get(ENTETE_APPAREIL_CONNU) === '1',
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
