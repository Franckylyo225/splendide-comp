import { NextResponse } from 'next/server';
import { redirect } from 'next/navigation';
import { enregistrerNotation } from '@/modules/jury/service';
import { sessionJure } from '@/modules/jury/session';

/** Enregistre un brouillon ou valide. Appelé aussi bien par le formulaire
 *  classique (sans JavaScript) que par l'enregistrement automatique. */
export async function POST(
  requete: Request,
  { params }: { params: Promise<{ participationId: string }> },
) {
  const session = await sessionJure();
  if (!session) redirect('/jury');

  const { participationId } = await params;
  const formulaire = await requete.formData();
  const action = String(formulaire.get('action') ?? 'brouillon');
  const sansRedirection = requete.headers.get('x-sans-redirection') === '1';

  const valeurs: Record<string, number | null> = {};
  const commentaires: Record<string, string> = {};
  for (const [cle, valeur] of formulaire.entries()) {
    if (cle.startsWith('note-')) {
      const n = Number(valeur);
      valeurs[cle.slice(5)] = Number.isFinite(n) ? n : null;
    }
    if (cle.startsWith('commentaire-')) commentaires[cle.slice(12)] = String(valeur);
  }

  // Deux temps pour la validation : le premier envoi enregistre le brouillon
  // et demande confirmation, le second valide pour de bon.
  const valider = action === 'valider-confirme';

  const resultat = await enregistrerNotation({
    jureId: session.jureId,
    participationId,
    valeurs,
    commentaires,
    commentaireGlobal: String(formulaire.get('commentaireGlobal') ?? ''),
    valider,
  });

  if (sansRedirection) {
    return NextResponse.json(resultat, { status: resultat.ok ? 200 : 400 });
  }

  if (!resultat.ok) {
    redirect(`/jury/noter/${participationId}?e=${encodeURIComponent(resultat.message)}`);
  }

  if (action === 'valider') redirect(`/jury/noter/${participationId}?confirmer=1`);
  if (valider) redirect('/jury/liste');
  redirect(`/jury/noter/${participationId}`);
}
