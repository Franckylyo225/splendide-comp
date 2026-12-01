import { NextResponse } from 'next/server';

/** L'OTP n'existe plus : le vote se fait par IP. */
export async function POST() {
  return NextResponse.json(
    { ok: false, message: "Le vote par numéro de téléphone n'est plus disponible. Utilisez /api/vote." },
    { status: 410 },
  );
}
