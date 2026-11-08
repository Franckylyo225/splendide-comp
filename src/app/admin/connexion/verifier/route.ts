import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { rateLimiter } from '@/lib/adapters';
import { env } from '@/lib/env';
import { tronquerIp } from '@/lib/securite/hachage';
import {
  ROLES_AVEC_DEUX_FACTEURS,
  motDePasseCorrect,
  ouvrirSessionAdmin,
  utilisateurParEmail,
  type Role,
} from '@/modules/admin/auth';
import {
  COOKIE_PRE_ADMIN,
  DUREE_PRE_SESSION_SECONDES,
  signerPreSession,
} from '@/modules/admin/jeton-session';
import { contexteRequete } from '@/modules/vote/requete';

export async function POST(requete: Request) {
  const formulaire = await requete.formData();
  const email = String(formulaire.get('email') ?? '');
  const motDePasse = String(formulaire.get('motDePasse') ?? '');

  const { ip } = await contexteRequete();
  const verdict = await rateLimiter.consommer(`admin:${tronquerIp(ip) ?? 'inconnue'}`, 10, 900);
  if (!verdict.autorise) redirect('/admin/connexion?e=identifiants');

  const utilisateur = await utilisateurParEmail(email);
  // Message identique dans tous les cas : on ne dit pas si le compte existe.
  if (!utilisateur || !(await motDePasseCorrect(motDePasse, utilisateur.motDePasseHash))) {
    redirect('/admin/connexion?e=identifiants');
  }

  const exigeDeuxFacteurs = ROLES_AVEC_DEUX_FACTEURS.includes(utilisateur.role as Role);

  if (exigeDeuxFacteurs) {
    if (!utilisateur.deuxFacteursSecret) redirect('/admin/connexion?e=secret_manquant');
    (await cookies()).set(
      COOKIE_PRE_ADMIN,
      await signerPreSession(utilisateur.id, env.SESSION_SECRET),
      {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/admin',
        maxAge: DUREE_PRE_SESSION_SECONDES,
      },
    );
    redirect('/admin/connexion');
  }

  await ouvrirSessionAdmin({
    utilisateurId: utilisateur.id,
    role: utilisateur.role,
    nom: utilisateur.nom,
  });
  redirect('/admin');
}
