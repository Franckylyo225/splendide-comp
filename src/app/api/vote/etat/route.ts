import { NextResponse } from 'next/server';
import { contexteRequete } from '@/modules/vote/requete';
import { etatPourVisiteur } from '@/modules/vote/service';

export async function GET(requete: Request) {
  const slug = new URL(requete.url).searchParams.get('slug');
  if (!slug) return NextResponse.json({ connu: false }, { status: 400 });

  const { appareil } = await contexteRequete();
  const etat = await etatPourVisiteur(slug, appareil);

  return NextResponse.json(etat, {
    headers: { 'Cache-Control': 'no-store, private' },
  });
}
