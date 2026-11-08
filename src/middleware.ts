import { NextResponse, type NextRequest } from 'next/server';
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

const PUBLIQUES = ['/jury', '/jury/acces', '/jury/demander'];

export async function middleware(requete: NextRequest) {
  const chemin = requete.nextUrl.pathname;
  const reponse = NextResponse.next();

  reponse.headers.set('X-Content-Type-Options', 'nosniff');
  reponse.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  reponse.headers.set('X-Frame-Options', 'DENY');

  if (!chemin.startsWith('/jury') || PUBLIQUES.includes(chemin)) return reponse;

  const secret = process.env.SESSION_SECRET ?? '';
  const session = await verifierSession(requete.cookies.get(COOKIE_JURY)?.value, secret);

  if (!session) {
    const vers = requete.nextUrl.clone();
    vers.pathname = '/jury';
    vers.search = '';
    return NextResponse.redirect(vers);
  }

  // Session glissante : deux heures à partir de cette page, pas de la connexion.
  reponse.cookies.set(
    COOKIE_JURY,
    await signerSession(session, secret),
    optionsCookieJury(process.env.NODE_ENV === 'production'),
  );

  return reponse;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|fonts|logos|favicon.ico).*)'],
};
