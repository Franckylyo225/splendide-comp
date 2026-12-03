import { eq, sql as raw } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { db } from '@/db/client';
import { participations } from '@/db/schema';
import { sessionAdmin } from '@/modules/admin/auth';
import { competitionParAnnee, finalistesDe } from '@/modules/admin/competitions';
import { detailSql } from '@/lib/erreurs';
import { invaliderEdition } from '@/modules/admin/invalidation';

/** Les notes du jury, saisies par l'équipe.
 *
 *  Un seul envoi pour toutes les finalistes : l'écran est une liste, pas vingt
 *  formulaires. Un champ vide signifie « pas encore notée », ce qui est un état
 *  normal — et différent d'un zéro. */
export async function POST(requete: Request, { params }: { params: Promise<{ annee: string }> }) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');

  const { annee } = await params;
  const competition = await competitionParAnnee(Number(annee));
  if (!competition) redirect('/admin');

  const retour = `/admin/competition/${competition.annee}/resultats`;
  if (competition.resultatsPubliesLe) {
    redirect(`${retour}?e=${encodeURIComponent('Les résultats sont proclamés : les notes sont figées.')}`);
  }

  const f = await requete.formData();
  const finalistes = await finalistesDe(competition.id);

  let modifiees = 0;
  for (const finaliste of finalistes) {
    const brut = f.get(`note-${finaliste.participationId}`);
    if (brut === null) continue;

    const texte = String(brut).trim().replace(',', '.');
    const valeur = texte === '' ? null : Number(texte);

    if (valeur !== null && (!Number.isFinite(valeur) || valeur < 0 || valeur > 20)) {
      redirect(
        `${retour}?e=${encodeURIComponent(
          `La note de ${finaliste.prenom} ${finaliste.nom} doit être entre 0 et 20.`,
        )}`,
      );
    }
    if (valeur === finaliste.noteJurySur20) continue;

    try {
      await db
        .update(participations)
        .set({ noteJurySur20: valeur === null ? null : valeur.toFixed(2) })
        .where(eq(participations.id, finaliste.participationId));
    } catch (err) {
      if (detailSql(err).includes('participations_note_sur20')) {
        redirect(
          `${retour}?e=${encodeURIComponent(
            `La note de ${finaliste.prenom} ${finaliste.nom} est hors de l’échelle sur 20.`,
          )}`,
        );
      }
      throw err;
    }
    modifiees++;
  }

  if (modifiees > 0) {
    await db.execute(
      raw`select audit_append('admin', ${session.utilisateurId}, 'jury.notes_saisies', 'edition',
                              ${competition.id},
                              ${JSON.stringify({ modifiees })}::jsonb)`,
    );
    invaliderEdition();
  }

  redirect(
    `${retour}?ok=${encodeURIComponent(
      modifiees === 0
        ? 'Aucun changement.'
        : `${modifiees} note${modifiees > 1 ? 's' : ''} enregistrée${modifiees > 1 ? 's' : ''}.`,
    )}`,
  );
}
