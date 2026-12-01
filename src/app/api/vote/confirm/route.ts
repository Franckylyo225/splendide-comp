import { NextResponse } from 'next/server';

/** La confirmation par code n'existe plus : le vote se fait par IP. */
export async function POST() {
  return NextResponse.json(
    { ok: false, message: "La confirmation par code n'est plus disponible. Utilisez /api/vote." },
    { status: 410 },
  );
}
