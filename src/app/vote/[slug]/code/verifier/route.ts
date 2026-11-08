import { redirect } from 'next/navigation';
import { contexteRequete } from '@/modules/vote/requete';
import { confirmerCode } from '@/modules/vote/service';
import { effacerIntention, intentionCourante, poserSessionVotant } from '@/modules/vote/session';

/** Étape 2 sans JavaScript. Le code peut arriver en six champs séparés
 *  (`code-0` à `code-5`) ou en un seul : les deux formes sont acceptées. */
export async function POST(requete: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const formulaire = await requete.formData();

  const champs = [0, 1, 2, 3, 4, 5]
    .map((i) => String(formulaire.get(`code-${i}`) ?? ''))
    .join('');
  const code = (champs || String(formulaire.get('code') ?? '')).replace(/\D/g, '').slice(0, 6);

  const intention = await intentionCourante();
  if (!intention || intention.slug !== slug) redirect(`/vote/${slug}/numero?e=intention_inconnue`);

  const { ip, empreinte, source } = await contexteRequete(new URL(requete.url));
  const resultat = await confirmerCode({
    demandeId: intention.demandeId,
    code,
    slug,
    ip,
    empreinte,
    source,
  });

  if (!resultat.ok) {
    const essais = resultat.essaisRestants !== undefined ? `&essais=${resultat.essaisRestants}` : '';
    redirect(`/vote/${slug}/code?e=${resultat.code}${essais}`);
  }

  await poserSessionVotant(resultat.votantId, resultat.dureeSessionJours);
  await effacerIntention();
  redirect(`/vote/${slug}/merci`);
}
