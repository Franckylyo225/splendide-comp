import { eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { editions, prix } from '@/db/schema';
import type { Retour } from '@/modules/admin/prix';

/** Ce que les trois routes des prix partagent.
 *
 *  Le message est encodé **une fois**, ici. La page ne le redécode jamais :
 *  Next décode déjà les paramètres d'URL, et `decodeURIComponent` plante dès
 *  que le texte contient un « % ». */
export function champsDuFormulaire(f: FormData) {
  const champ = (nom: string) => String(f.get(nom) ?? '');
  return {
    nom: champ('nom'),
    montantFcfa: champ('montantFcfa'),
    mode: champ('mode'),
    categorieId: champ('categorieId'),
    laureateChoisieId: champ('laureateChoisieId'),
    description: champ('description'),
  };
}

export function adresseResultats(annee: number, retour: Retour, prixId?: string): string {
  const parametres = new URLSearchParams();
  parametres.set(retour.ok ? 'ok' : 'e', retour.message);
  // Un refus réaffiche la fiche sur le prix concerné : la correction se fait
  // là où la saisie a eu lieu.
  if (!retour.ok && prixId) parametres.set('prix', prixId);
  return `/admin/competition/${annee}/resultats?${parametres.toString()}`;
}

/** L'année d'un prix, pour savoir où revenir. */
export async function anneeDuPrix(id: string): Promise<number | null> {
  const [ligne] = await db
    .select({ annee: editions.annee })
    .from(prix)
    .innerJoin(editions, eq(editions.id, prix.editionId))
    .where(eq(prix.id, id))
    .limit(1);
  return ligne?.annee ?? null;
}
