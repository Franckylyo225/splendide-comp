import { redirect } from 'next/navigation';
import { contexteRequete } from '@/modules/vote/requete';
import { voterParIp } from '@/modules/vote/service';

/** Vote sans JavaScript : le bouton Voter poste ici, le vote est enregistré
 *  par IP et on redirige vers la page de confirmation. */
export async function POST(requete: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const url = new URL(requete.url);
  const { ip, empreinte } = await contexteRequete(url);

  const resultat = await voterParIp({
    slug,
    ip,
    empreinte,
    source: url.searchParams.get('src'),
  });

  if (!resultat.ok) redirect(`/vote/${slug}?e=${resultat.code}`);

  redirect(`/vote/${slug}/merci`);
}
