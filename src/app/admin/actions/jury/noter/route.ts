import { redirect } from 'next/navigation';
import { aLeDroit, sessionAdmin } from '@/modules/admin/auth';
import { enregistrerNotation } from '@/modules/jury/service';

export async function POST(requete: Request) {
  const session = await sessionAdmin();
  if (!session || !aLeDroit(session.role, 'gererJury')) redirect('/admin?e=droit');

  const f = await requete.formData();
  const jureId = String(f.get('jureId') ?? '');
  const participationId = String(f.get('participationId') ?? '');
  const action = String(f.get('action') ?? 'brouillon');

  if (!jureId || !participationId) redirect('/admin/competition/jury');

  const valeurs: Record<string, number | null> = {};
  const commentaires: Record<string, string> = {};

  for (const [cle, val] of f.entries()) {
    if (cle.startsWith('note:')) {
      const critereId = cle.slice(5);
      const num = Number(val);
      valeurs[critereId] = val === '' || isNaN(num) ? null : num;
    }
    if (cle.startsWith('com:')) {
      const critereId = cle.slice(4);
      commentaires[critereId] = String(val);
    }
  }

  const resultat = await enregistrerNotation({
    jureId,
    participationId,
    valeurs,
    commentaires,
    commentaireGlobal: String(f.get('commentaireGlobal') ?? ''),
    valider: action === 'valider',
  });

  const retour = `/admin/competition/jury/noter/${jureId}/${participationId}`;

  if (!resultat.ok) redirect(`${retour}?e=${encodeURIComponent(resultat.message)}`);

  redirect(`${retour}?ok=${action === 'valider' ? 'valide' : 'enregistre'}`);
}
