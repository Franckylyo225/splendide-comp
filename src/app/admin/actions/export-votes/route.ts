import { sessionAdmin } from '@/modules/admin/auth';
import { editionPilotee } from '@/modules/admin/tableau-de-bord';
import { exporterVotesCsv } from '@/modules/admin/votes';

/** Export complet pour contrôle externe (brief §6.7). */
export async function GET() {
  const session = await sessionAdmin();
  if (!session) return new Response('Non autorisé', { status: 401 });

  const pilotee = await editionPilotee();
  if (!pilotee) return new Response('Aucune édition', { status: 404 });

  const csv = await exporterVotesCsv(pilotee.edition.id);
  const nom = `votes-${pilotee.edition.annee}-${new Date().toISOString().slice(0, 10)}.csv`;

  return new Response('﻿' + csv, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="${nom}"`,
      'cache-control': 'no-store',
    },
  });
}
