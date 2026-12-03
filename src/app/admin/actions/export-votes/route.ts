import { sessionAdmin } from '@/modules/admin/auth';
import { competitionCourante } from '@/modules/admin/competitions';
import { exporterVotesCsv } from '@/modules/admin/votes';

/** Export complet pour contrôle externe (brief §6.7). */
export async function GET() {
  const session = await sessionAdmin();
  if (!session) return new Response('Non autorisé', { status: 401 });

  const competition = await competitionCourante();
  if (!competition) return new Response('Aucune édition', { status: 404 });

  const csv = await exporterVotesCsv(competition.id);
  const nom = `votes-${competition.annee}-${new Date().toISOString().slice(0, 10)}.csv`;

  return new Response('﻿' + csv, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="${nom}"`,
      'cache-control': 'no-store',
    },
  });
}
