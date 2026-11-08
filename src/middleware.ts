import { NextResponse, type NextRequest } from 'next/server';
import {
  COOKIE_ADMIN,
  optionsCookieAdmin,
  signerSessionAdmin,
  verifierSessionAdmin,
} from '@/modules/admin/jeton-session';
import {
  COOKIE_JURY,
  optionsCookieJury,
  signerSession,
  verifierSession,
} from '@/modules/jury/jeton-session';

/** Deux rôles :
 *   1. protéger l'espace jury — une page privée ne doit jamais commencer à se
 *      rendre sans session valide ;
 *   2. repousser la déconnexion automatique à chaque page vue. Un cookie ne
 *      peut pas être posé pendant le rendu d'une page : c'est ici que ça se
 *      passe.
 *  Les en-têtes de sécurité sont posés pour tout le site. */

const JURY_PUBLIQUES = ['/jury', '/jury/acces', '/jury/demander'];
const ADMIN_PUBLIQUES = [
  '/admin/connexion',
  '/admin/connexion/verifier',
  '/admin/connexion/code',
];

export async function middleware(requete: NextRequest) {
  const chemin = requete.nextUrl.pathname;
  const reponse = NextResponse.next();

  reponse.headers.set('X-Content-Type-Options', 'nosniff');
  reponse.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  reponse.headers.set('X-Frame-Options', 'DENY');

  const secret = process.env.SESSION_SECRET ?? '';
  const production = process.env.NODE_ENV === 'production';

  if (chemin.startsWith('/jury') && !JURY_PUBLIQUES.includes(chemin)) {
    const session = await verifierSession(requete.cookies.get(COOKIE_JURY)?.value, secret);
    if (!session) return versConnexion(requete, '/jury');

    // Session glissante : deux heures à partir de cette page, pas de la connexion.
    reponse.cookies.set(
      COOKIE_JURY,
      await signerSession(session, secret),
      optionsCookieJury(production),
    );
    return reponse;
  }

  if (chemin.startsWith('/admin') && !ADMIN_PUBLIQUES.includes(chemin)) {
    const session = await verifierSessionAdmin(requete.cookies.get(COOKIE_ADMIN)?.value, secret);
    if (!session) return versConnexion(requete, '/admin/connexion');

    reponse.cookies.set(
      COOKIE_ADMIN,
      await signerSessionAdmin(session, secret),
      optionsCookieAdmin(production),
    );
    // Le back-office ne doit jamais être indexé ni mis en cache.
    reponse.headers.set('X-Robots-Tag', 'noindex, nofollow');
    reponse.headers.set('Cache-Control', 'no-store, private');
    return reponse;
  }

  return reponse;
}

function versConnexion(requete: NextRequest, chemin: string) {
  const vers = requete.nextUrl.clone();
  vers.pathname = chemin;
  vers.search = '';
  return NextResponse.redirect(vers);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|fonts|logos|favicon.ico).*)'],
};
