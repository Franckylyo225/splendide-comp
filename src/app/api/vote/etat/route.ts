import { NextResponse } from 'next/server';
import { etatPourVotant } from '@/modules/vote/service';
import { sessionVotant } from '@/modules/vote/session';

/** Appelé par l'îlot client après hydratation : il corrige l'état du bouton
 *  sans que la page cessent d'être servie depuis le cache
 *  (docs/ARCHITECTURE.md §4). Jamais mis en cache lui-même. */
export async function GET(requete: Request) {
  const slug = new URL(requete.url).searchParams.get('slug');
  if (!slug) return NextResponse.json({ connu: false }, { status: 400 });

  const session = await sessionVotant();
  const etat = await etatPourVotant(slug, session?.votantId ?? null);

  return NextResponse.json(etat, {
    headers: { 'Cache-Control': 'no-store, private' },
  });
}
