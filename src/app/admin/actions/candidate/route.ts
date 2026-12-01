import { and, eq, sql as raw } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { db } from '@/db/client';
import { consentements, participations } from '@/db/schema';
import { aLeDroit, sessionAdmin } from '@/modules/admin/auth';
import { invaliderCandidate, invaliderEdition } from '@/modules/admin/invalidation';

const TYPES = [
  'nom_photo',
  'video',
  'niveau_etudes',
  'chiffre_affaires',
  'communication_future',
] as const;

export async function POST(requete: Request) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');
  if (!aLeDroit(session.role, 'gererCandidates')) redirect('/admin/competition/candidates?e=droit');

  const f = await requete.formData();
  const participationId = String(f.get('participationId') ?? '');
  const slug = String(f.get('slug') ?? '');

  const [avant] = await db
    .select()
    .from(participations)
    .where(eq(participations.id, participationId))
    .limit(1);
  if (!avant) redirect('/admin/competition/candidates?e=introuvable');

  const caBrut = String(f.get('caFcfa') ?? '').trim();
  const publiee = f.get('publiee') === 'on';

  await db
    .update(participations)
    .set({
      statut: String(f.get('statut') ?? avant.statut) as typeof avant.statut,
      categorieId: String(f.get('categorieId') ?? '') || avant.categorieId,
      zoneId: String(f.get('zoneId') ?? '') || null,
      videoRef: String(f.get('videoRef') ?? '').trim() || null,
      niveauEtudes: String(f.get('niveauEtudes') ?? '').trim() || null,
      presentation: String(f.get('presentation') ?? '').trim() || null,
      // Le chiffre d'affaires n'est modifiable que par le super-admin.
      caCompetitionFcfa: aLeDroit(session.role, 'saisirChiffreAffaires')
        ? caBrut === ''
          ? null
          : Number(caBrut)
        : avant.caCompetitionFcfa,
      publieeLe: publiee ? (avant.publieeLe ?? new Date()) : null,
    })
    .where(eq(participations.id, participationId));

  const accordes = new Set(f.getAll('consentement').map(String));
  for (const type of TYPES) {
    const accorde = accordes.has(type);
    const [existant] = await db
      .select({ id: consentements.id })
      .from(consentements)
      .where(
        and(eq(consentements.participationId, participationId), eq(consentements.type, type)),
      )
      .limit(1);

    if (existant) {
      await db
        .update(consentements)
        .set({ accorde, saisiPar: session.utilisateurId, date: new Date() })
        .where(eq(consentements.id, existant.id));
    } else {
      await db
        .insert(consentements)
        .values({ participationId, type, accorde, saisiPar: session.utilisateurId });
    }
  }

  await db.execute(
    raw`select audit_append('admin'::acteur_audit, ${session.utilisateurId},
                            'candidate.modifiee', 'participation', ${participationId},
                            ${JSON.stringify({ publiee, statut: String(f.get('statut') ?? '') })}::jsonb)`,
  );

  invaliderCandidate(slug);
  invaliderEdition();
  redirect('/admin/competition/candidates?ok=1');
}
