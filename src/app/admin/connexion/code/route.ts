import { eq } from 'drizzle-orm';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { db } from '@/db/client';
import { utilisateurs } from '@/db/schema';
import { env } from '@/lib/env';
import { codeTotpCorrect, ouvrirSessionAdmin } from '@/modules/admin/auth';
import { COOKIE_PRE_ADMIN, verifierPreSession } from '@/modules/admin/jeton-session';

export async function POST(requete: Request) {
  const formulaire = await requete.formData();
  const code = String(formulaire.get('code') ?? '');

  const pot = await cookies();
  const utilisateurId = await verifierPreSession(
    pot.get(COOKIE_PRE_ADMIN)?.value,
    env.SESSION_SECRET,
  );
  if (!utilisateurId) redirect('/admin/connexion?e=expire');

  const [utilisateur] = await db
    .select()
    .from(utilisateurs)
    .where(eq(utilisateurs.id, utilisateurId))
    .limit(1);

  if (!utilisateur?.deuxFacteursSecret || !codeTotpCorrect(utilisateur.deuxFacteursSecret, code)) {
    redirect('/admin/connexion?e=code');
  }

  pot.delete({ name: COOKIE_PRE_ADMIN, path: '/admin' });
  await db
    .update(utilisateurs)
    .set({ derniereConnexionLe: new Date() })
    .where(eq(utilisateurs.id, utilisateur.id));

  await ouvrirSessionAdmin({
    utilisateurId: utilisateur.id,
    role: utilisateur.role,
    nom: utilisateur.nom,
  });
  redirect('/admin');
}
