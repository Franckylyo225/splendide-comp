import { redirect } from 'next/navigation';
import { getEditionCourante } from '@/modules/edition/courante';

/** Raccourci stable, utilisé par l'en-tête et par les messages partagés :
 *  il suit l'édition courante sans qu'on ait à changer les liens chaque année. */
export async function GET() {
  const edition = await getEditionCourante();
  redirect(edition ? `/edition/${edition.annee}/finalistes` : '/');
}
