import { eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { editions, participations } from '@/db/schema';
import type { Retour } from '@/modules/admin/finalistes';

/** Ce que les trois routes des finalistes partagent.
 *
 *  Un message d'erreur passé en `?e=` ne se **redécode jamais** côté page :
 *  Next décode déjà les paramètres d'URL, et `decodeURIComponent` plante dès
 *  que le message contient un « % ». On encode ici, une fois. */

export function champsDuFormulaire(f: FormData) {
  const champ = (nom: string) => String(f.get(nom) ?? '');
  return {
    prenom: champ('prenom'),
    nom: champ('nom'),
    categorieId: champ('categorieId'),
    videoRef: champ('videoRef'),
    presentation: champ('presentation'),
    photo: f.get('photo'),
  };
}

export function adresseFinalistes(annee: number, retour: Retour, modifier?: string): string {
  const base = `/admin/competition/${annee}/finalistes`;
  const parametres = new URLSearchParams();
  if (retour.ok) parametres.set('ok', retour.message);
  else parametres.set('e', retour.message);
  if (modifier) parametres.set('modifier', modifier);
  return `${base}?${parametres.toString()}`;
}

/** Même chose, quand on ne connaît que la participation. */
export async function retourFinalistes(
  participationId: string,
  retour: Retour,
  modifier?: string,
): Promise<string> {
  const [ligne] = await db
    .select({ annee: editions.annee })
    .from(participations)
    .innerJoin(editions, eq(editions.id, participations.editionId))
    .where(eq(participations.id, participationId))
    .limit(1);

  if (!ligne) return '/admin';
  return adresseFinalistes(ligne.annee, retour, retour.ok ? undefined : modifier);
}
