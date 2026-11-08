import { redirect } from 'next/navigation';
import { rateLimiter } from '@/lib/adapters';
import { tronquerIp } from '@/lib/securite/hachage';
import { contexteRequete } from '@/modules/vote/requete';
import { demanderLien } from '@/modules/jury/service';

export async function POST(requete: Request) {
  const formulaire = await requete.formData();
  const email = String(formulaire.get('email') ?? '').trim();
  if (!email) redirect('/jury?e=email_manquant');

  // Même sans révéler qui est juré, on borne les envois par connexion.
  const { ip } = await contexteRequete();
  const verdict = await rateLimiter.consommer(`jury:${tronquerIp(ip) ?? 'inconnue'}`, 5, 900);
  if (verdict.autorise) await demanderLien(email);

  // La réponse est la même dans tous les cas : pas d'énumération des comptes.
  redirect('/jury?envoye=1');
}
