import { eq, sql as raw } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { db } from '@/db/client';
import { candidates, participations } from '@/db/schema';
import { aLeDroit, sessionAdmin } from '@/modules/admin/auth';
import { invaliderEdition } from '@/modules/admin/invalidation';
import { editionPilotee } from '@/modules/admin/tableau-de-bord';
import { detailSql } from '@/lib/erreurs';

function slugifier(prenom: string, nom: string): string {
  return `${prenom}-${nom}`
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9-]/gi, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
}

export async function POST(requete: Request) {
  const session = await sessionAdmin();
  if (!session) redirect('/admin/connexion');
  if (!aLeDroit(session.role, 'gererCandidates')) redirect('/admin/competition/candidates?e=droit');

  const f = await requete.formData();
  const prenom = String(f.get('prenom') ?? '').trim();
  const nom = String(f.get('nom') ?? '').trim();
  const categorieId = String(f.get('categorieId') ?? '').trim();
  const zoneId = String(f.get('zoneId') ?? '').trim() || null;

  if (!prenom || !nom) {
    redirect('/admin/competition/candidates?e=prenom-nom-requis');
  }
  if (!categorieId) {
    redirect('/admin/competition/candidates?e=categorie-requise');
  }

  const pilotee = await editionPilotee();
  if (!pilotee) redirect('/admin?e=edition');
  const editionId = pilotee.edition.id;

  const slug = slugifier(prenom, nom);

  const [existante] = await db
    .select({ id: candidates.id })
    .from(candidates)
    .where(eq(candidates.slug, slug))
    .limit(1);

  if (existante) {
    redirect('/admin/competition/candidates?e=slug-existe');
  }

  try {
    const [prochainNumero] = await db.execute<{ n: number }>(raw`
      SELECT coalesce(max(ordre_affichage), 0) + 1 AS n
      FROM participations WHERE edition_id = ${editionId}`);

    const [creee] = await db
      .insert(candidates)
      .values({ prenom, nom, slug })
      .returning({ id: candidates.id });

    const [part] = await db
      .insert(participations)
      .values({
        editionId,
        candidateId: creee.id,
        categorieId,
        zoneId,
        statut: 'inscrite',
        ordreAffichage: Number(prochainNumero?.n ?? 1),
      })
      .returning({ id: participations.id });

    await db.execute(
      raw`select audit_append('admin'::acteur_audit, ${session.utilisateurId},
                              'candidate.ajoutee', 'participation', ${part.id},
                              ${JSON.stringify({ prenom, nom, slug })}::jsonb)`,
    );

    invaliderEdition();
    redirect(`/admin/competition/candidates?ok=ajout&fiche=${part.id}`);
  } catch (err) {
    const detail = detailSql(err);
    if (detail?.includes('participations_edition_candidate')) {
      redirect('/admin/competition/candidates?e=deja-inscrite');
    }
    throw err;
  }
}
