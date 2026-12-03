import { NextResponse } from 'next/server';
import { z } from 'zod';
import { MESSAGES } from '@/modules/vote/messages';
import { contexteRequete } from '@/modules/vote/requete';
import { voter } from '@/modules/vote/service';

const schema = z.object({
  slug: z.string().min(1).max(120),
  source: z.string().max(16).nullable().optional(),
  /** Jeton du widget Turnstile, quand il est en service. */
  captcha: z.string().max(4096).nullable().optional(),
});

export async function POST(requete: Request) {
  const corps = schema.safeParse(await requete.json().catch(() => null));
  if (!corps.success) {
    return NextResponse.json({ ok: false, message: MESSAGES.serviceIndisponible }, { status: 400 });
  }

  const { appareil, appareilConnu, ip, empreinte } = await contexteRequete();
  const resultat = await voter({
    slug: corps.data.slug,
    appareil,
    appareilConnu,
    jetonCaptcha: corps.data.captcha ?? null,
    ip,
    empreinte,
    source: corps.data.source ?? null,
  });

  if (!resultat.ok) {
    const statut = resultat.code === 'trop_de_demandes' ? 429 : 400;
    return NextResponse.json(
      { ok: false, code: resultat.code, message: resultat.message },
      { status: statut },
    );
  }

  return NextResponse.json({
    ok: true,
    prenom: resultat.prenom,
    slug: resultat.slug,
    autreCategorie: resultat.autreCategorie,
  });
}
