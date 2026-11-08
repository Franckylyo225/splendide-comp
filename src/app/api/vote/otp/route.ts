import { NextResponse } from 'next/server';
import { z } from 'zod';
import { MESSAGES } from '@/modules/vote/messages';
import { contexteRequete } from '@/modules/vote/requete';
import { demanderCode } from '@/modules/vote/service';
import { poserIntention, poserSessionVotant } from '@/modules/vote/session';
import { ficheParSlug } from '@/modules/candidates/requetes';

const schema = z.object({
  slug: z.string().min(1).max(120),
  numero: z.string().min(1).max(32),
  captcha: z.string().nullable().optional(),
  sms: z.boolean().optional(),
});

export async function POST(requete: Request) {
  const corps = schema.safeParse(await requete.json().catch(() => null));
  if (!corps.success) {
    return NextResponse.json({ ok: false, message: MESSAGES.numeroIncomplet }, { status: 400 });
  }

  const { ip, empreinte } = await contexteRequete();
  const resultat = await demanderCode({
    slug: corps.data.slug,
    numeroSaisi: corps.data.numero,
    ip,
    empreinte,
    jetonCaptcha: corps.data.captcha ?? null,
    forcerSms: corps.data.sms,
  });

  if (!resultat.ok) {
    const statut = resultat.code === 'trop_de_demandes' ? 429 : 400;
    return NextResponse.json({ ok: false, code: resultat.code, message: resultat.message }, { status: statut });
  }

  // Édition sans code : le vote est déjà enregistré, on ouvre la session et
  // le client passe directement à la confirmation.
  if ('voteDirect' in resultat) {
    await poserSessionVotant(resultat.votantId, resultat.dureeSessionJours);
    return NextResponse.json({
      ok: true,
      voteDirect: true,
      prenom: resultat.prenom,
      autreCategorie: resultat.autreCategorie,
    });
  }

  const fiche = await ficheParSlug(corps.data.slug);
  await poserIntention({
    demandeId: resultat.demandeId,
    slug: corps.data.slug,
    participationId: fiche!.participationId,
    categorieId: fiche!.categorie.id,
    canal: resultat.canal,
    numeroMasque: resultat.numeroMasque,
  });

  return NextResponse.json({
    ok: true,
    canal: resultat.canal,
    numeroMasque: resultat.numeroMasque,
  });
}
