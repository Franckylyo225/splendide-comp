import { eq, inArray, sql as raw } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { db } from '@/db/client';
import { editions, phases, reglesDeVote } from '@/db/schema';
import { aLeDroit, sessionAdmin } from '@/modules/admin/auth';
import { invaliderEdition } from '@/modules/admin/invalidation';

export async function POST(requete: Request) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');
  if (!aLeDroit(session.role, 'configurerEdition')) redirect('/admin/competition/editions?e=droit');

  const f = await requete.formData();
  const editionId = String(f.get('editionId') ?? '');
  const retour = `/admin/competition/editions?edition=${editionId}`;

  const jury = Number(f.get('poidsJury') ?? 0);
  const publicPct = Number(f.get('poidsPublic') ?? 0);
  const ca = Number(f.get('poidsCa') ?? 0);

  if (jury + publicPct + ca !== 100) {
    redirect(
      `${retour}&e=${encodeURIComponent(
        `La somme des pondérations fait ${jury + publicPct + ca} % : elle doit faire exactement 100 %.`,
      )}`,
    );
  }

  const ouverture = String(f.get('ouverture') ?? '');
  const fermeture = String(f.get('fermeture') ?? '');
  if (ouverture && fermeture && new Date(ouverture) >= new Date(fermeture)) {
    redirect(
      `${retour}&e=${encodeURIComponent('La clôture doit être postérieure à l’ouverture.')}`,
    );
  }

  await db
    .update(editions)
    .set({
      poidsJury: (jury / 100).toFixed(3),
      poidsPublic: (publicPct / 100).toFixed(3),
      poidsCa: (ca / 100).toFixed(3),
    })
    .where(eq(editions.id, editionId));

  await db
    .update(reglesDeVote)
    .set({
      ouverture: ouverture ? new Date(ouverture) : null,
      fermeture: fermeture ? new Date(fermeture) : null,
      affichageCompteurs: String(
        f.get('affichageCompteurs') ?? 'masques',
      ) as 'masques' | 'visibles' | 'masques_derniere_journee',
      plafondOtpParIpHeure: Number(f.get('plafondOtp') ?? 5),
      exigeOtp: f.get('exigeOtp') === 'on',
    })
    .where(eq(reglesDeVote.editionId, editionId));

  // Étapes affichées : cochées actives, les autres désactivées.
  const actives = f.getAll('phaseActive').map(String);
  await db.update(phases).set({ estActive: false }).where(eq(phases.editionId, editionId));
  if (actives.length > 0) {
    await db.update(phases).set({ estActive: true }).where(inArray(phases.id, actives));
  }

  await db.execute(
    raw`select audit_append('admin'::acteur_audit, ${session.utilisateurId},
                            'edition.parametres_modifies', 'edition', ${editionId},
                            ${JSON.stringify({ jury, public: publicPct, ca })}::jsonb)`,
  );

  invaliderEdition();
  redirect(`${retour}&ok=1`);
}
