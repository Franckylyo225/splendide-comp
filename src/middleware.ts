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
import {
  COOKIE_APPAREIL,
  ENTETE_APPAREIL,
  nouvelAppareil,
  optionsCookieAppareil,
  signerAppareil,
  verifierAppareil,
} from '@/modules/vote/appareil';

/** Trois rôles :
 *   1. protéger l'espace jury et le back-office — une page privée ne doit
 *      jamais commencer à se rendre sans session valide ;
 *   2. repousser la déconnexion automatique à chaque page vue ;
 *   3. donner une identité d'appareil à chaque visiteur du site public, qui
 *      porte la règle « un vote par appareil et par jour ».
 *
 *  Les trois tiennent au même fait : **un cookie ne peut pas être posé pendant
 *  le rendu d'une page**. C'est ici que ça se passe, ou nulle part.
 *
 *  Les en-têtes de sécurité sont posés pour tout le site. */

const JURY_PUBLIQUES = ['/jury', '/jury/acces', '/jury/demander'];
const ADMIN_PUBLIQUES = [
  '/admin/connexion',
  '/admin/connexion/verifier',
  '/admin/connexion/code',
];

export async function middleware(requete: NextRequest) {
  const chemin = requete.nextUrl.pathname;
  const secretAppareil = process.env.SESSION_SECRET ?? '';

  // L'appareil est relu du cookie signé, ou fabriqué s'il n'y en a pas. On le
  // transmet au rendu par un en-tête de requête : au premier passage, le cookie
  // n'est posé que dans la réponse, donc `cookies()` ne le verrait pas encore.
  // L'en-tête est **écrasé à chaque requête**, jamais lu du client : sinon
  // n'importe qui enverrait l'appareil de son choix et voterait sans limite.
  const appareilConnu = await verifierAppareil(
    requete.cookies.get(COOKIE_APPAREIL)?.value,
    secretAppareil,
  );
  const appareil = appareilConnu ?? nouvelAppareil();

  const entetes = new Headers(requete.headers);
  entetes.set(ENTETE_APPAREIL, appareil);
  const reponse = NextResponse.next({ request: { headers: entetes } });

  if (!appareilConnu) {
    reponse.cookies.set(
      COOKIE_APPAREIL,
      await signerAppareil(appareil, secretAppareil),
      optionsCookieAppareil(process.env.NODE_ENV === 'production'),
    );
  }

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
