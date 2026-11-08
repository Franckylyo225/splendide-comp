import { redirect } from 'next/navigation';
import { consommerJeton } from '@/modules/jury/service';
import { ouvrirSession } from '@/modules/jury/session';

/** Consomme le lien d'invitation et ouvre la session. */
export async function GET(requete: Request) {
  const jeton = new URL(requete.url).searchParams.get('jeton');
  if (!jeton) redirect('/jury?e=lien_invalide');

  const acces = await consommerJeton(jeton);
  if (!acces) redirect('/jury?e=lien_invalide');

  await ouvrirSession(acces.jureId, acces.editionId);
  redirect('/jury/liste');
}
