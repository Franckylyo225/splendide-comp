import { redirect } from 'next/navigation';
import { contexteRequete } from '@/modules/vote/requete';
import { voter } from '@/modules/vote/service';

/** Vote sans JavaScript : le bouton Voter poste ici, le vote est enregistré
 *  pour l'appareil et on redirige vers la page de confirmation. C'est le
 *  chemin de référence — la version avec script ne fait que l'habiller d'une
 *  modale, elle ne le remplace pas. */
export async function POST(requete: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const url = new URL(requete.url);
  const { appareil, ip, empreinte } = await contexteRequete(url);

  const resultat = await voter({
    slug,
    appareil,
    ip,
    empreinte,
    source: url.searchParams.get('src'),
  });

  if (!resultat.ok) redirect(`/vote/${slug}?e=${resultat.code}`);

  redirect(`/vote/${slug}/merci`);
}
