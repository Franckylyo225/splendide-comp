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
  const { appareil, appareilConnu, ip, empreinte } = await contexteRequete(url);

  // Pas de jeton de captcha ici : ce chemin est celui des navigateurs sans
  // JavaScript, qui ne peuvent pas en produire. C'est l'appareil reconnu qui
  // le tient.
  const resultat = await voter({
    slug,
    appareil,
    appareilConnu,
    jetonCaptcha: null,
    ip,
    empreinte,
    source: url.searchParams.get('src'),
  });

  if (!resultat.ok) redirect(`/vote/${slug}?e=${resultat.code}`);

  redirect(`/vote/${slug}/merci`);
}
