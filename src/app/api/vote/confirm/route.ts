import { NextResponse } from 'next/server';
import { z } from 'zod';
import { MESSAGES } from '@/modules/vote/messages';
import { contexteRequete } from '@/modules/vote/requete';
import { confirmerCode, voterAvecSession } from '@/modules/vote/service';
import {
  effacerIntention,
  intentionCourante,
  poserSessionVotant,
  sessionVotant,
} from '@/modules/vote/session';

const schema = z.object({
  slug: z.string().min(1).max(120),
  /** Absent quand le numéro est déjà vérifié : le vote se fait en un appui. */
  code: z.string().regex(/^\d{6}$/).optional(),
  source: z.string().max(16).nullable().optional(),
});

export async function POST(requete: Request) {
  const corps = schema.safeParse(await requete.json().catch(() => null));
  if (!corps.success) {
    return NextResponse.json({ ok: false, message: MESSAGES.serviceIndisponible }, { status: 400 });
  }

  const { ip, empreinte } = await contexteRequete();
  const session = await sessionVotant();

  const resultat = corps.data.code
    ? await (async () => {
        const intention = await intentionCourante();
        if (!intention || intention.slug !== corps.data.slug) {
          return {
            ok: false as const,
            code: 'intention_inconnue' as const,
            message: MESSAGES.serviceIndisponible,
          };
        }
        return confirmerCode({
          demandeId: intention.demandeId,
          code: corps.data.code!,
          slug: corps.data.slug,
          ip,
          empreinte,
          source: corps.data.source ?? null,
        });
      })()
    : session
      ? await voterAvecSession({
          slug: corps.data.slug,
          votantId: session.votantId,
          ip,
          empreinte,
          source: corps.data.source ?? null,
        })
      : {
          ok: false as const,
          code: 'intention_inconnue' as const,
          message: MESSAGES.serviceIndisponible,
        };

  if (!resultat.ok) {
    const statut = resultat.code === 'code_faux' || resultat.code === 'code_expire' ? 400 : 409;
    return NextResponse.json(
      { ok: false, code: resultat.code, message: resultat.message, essaisRestants: resultat.essaisRestants },
      { status: statut },
    );
  }

  await poserSessionVotant(resultat.votantId, resultat.dureeSessionJours);
  await effacerIntention();

  return NextResponse.json({
    ok: true,
    prenom: resultat.prenom,
    slug: resultat.slug,
    autreCategorie: resultat.autreCategorie,
  });
}
