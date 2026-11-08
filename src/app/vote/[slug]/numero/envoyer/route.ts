import { redirect } from 'next/navigation';
import { contexteRequete } from '@/modules/vote/requete';
import { demanderCode } from '@/modules/vote/service';
import { poserIntention, poserSessionVotant } from '@/modules/vote/session';
import { ficheParSlug } from '@/modules/candidates/requetes';

/** Étape 1 sans JavaScript : le formulaire poste ici, on redirige vers l'étape
 *  suivante ou on revient avec le code d'erreur dans l'URL. */
export async function POST(requete: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const formulaire = await requete.formData();
  const numero = String(formulaire.get('numero') ?? '');
  const sms = formulaire.get('canal') === 'sms';

  const { ip, empreinte } = await contexteRequete(new URL(requete.url));
  const resultat = await demanderCode({
    slug,
    numeroSaisi: numero,
    ip,
    empreinte,
    jetonCaptcha: String(formulaire.get('captcha') ?? '') || null,
    forcerSms: sms,
  });

  if (!resultat.ok) redirect(`/vote/${slug}/numero?e=${resultat.code}`);

  if ('voteDirect' in resultat) {
    await poserSessionVotant(resultat.votantId, resultat.dureeSessionJours);
    redirect(`/vote/${slug}/merci`);
  }

  const fiche = await ficheParSlug(slug);
  await poserIntention({
    demandeId: resultat.demandeId,
    slug,
    participationId: fiche!.participationId,
    categorieId: fiche!.categorie.id,
    canal: resultat.canal,
    numeroMasque: resultat.numeroMasque,
  });

  redirect(`/vote/${slug}/code`);
}
