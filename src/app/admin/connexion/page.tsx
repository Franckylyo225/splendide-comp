import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { env } from '@/lib/env';
import { sessionAdmin } from '@/modules/admin/auth';
import { COOKIE_PRE_ADMIN, verifierPreSession } from '@/modules/admin/jeton-session';

export const metadata: Metadata = { title: 'Connexion', robots: { index: false } };
export const dynamic = 'force-dynamic';

const MESSAGES: Record<string, string> = {
  identifiants: 'Adresse e-mail ou mot de passe incorrect.',
  code: 'Ce code n’est pas le bon. Vérifiez l’heure de votre téléphone.',
  expire: 'La session de connexion a expiré. Recommencez.',
  secret_manquant:
    'Le second facteur n’est pas encore configuré pour ce compte. Contactez le super-admin.',
};

/** Connexion du back-office : mot de passe, puis second facteur pour les rôles
 *  qui peuvent toucher aux votes. */
export default async function PageConnexionAdmin({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  if (await sessionAdmin()) redirect('/admin');
  const { e } = await searchParams;

  const preSession = await verifierPreSession(
    (await cookies()).get(COOKIE_PRE_ADMIN)?.value,
    env.SESSION_SECRET,
  );

  return (
    <div className="flex min-h-screen items-center justify-center bg-nuit-900 p-s-4">
      <div className="w-full max-w-[420px] rounded-bloc bg-white p-s-8">
        <p className="surtitre text-rose-600">Back-office</p>
        <h1 className="mt-s-2 font-display text-display-s">
          {preSession ? 'Second facteur' : 'Connexion'}
        </h1>

        {e && MESSAGES[e] && (
          <p role="alert" className="mt-s-5 rounded-champ bg-alerte-50 p-s-3 text-alerte-900">
            {MESSAGES[e]}
          </p>
        )}

        {preSession ? (
          <form method="post" action="/admin/connexion/code" className="mt-s-6">
            <label htmlFor="code" className="block font-bold">
              Code à six chiffres
            </label>
            <p className="mt-s-1 text-petit text-gris-600">
              Depuis votre application d’authentification.
            </p>
            <input
              id="code"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9 ]{6,8}"
              required
              autoFocus
              className="mt-s-3 min-h-[56px] w-full rounded-champ border-2 border-gris-200 text-center font-display text-display-s tracking-[0.3em] outline-none focus:border-rose-600"
            />
            <button
              type="submit"
              className="mt-s-5 flex min-h-vote w-full items-center justify-center rounded-pilule bg-rose-500 font-bold uppercase tracking-wide text-white"
            >
              Valider
            </button>
          </form>
        ) : (
          <form method="post" action="/admin/connexion/verifier" className="mt-s-6 space-y-s-4">
            <div>
              <label htmlFor="email" className="block font-bold">
                Adresse e-mail
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="username"
                className="mt-s-2 min-h-[52px] w-full rounded-champ border-2 border-gris-200 px-s-4 outline-none focus:border-rose-600"
              />
            </div>
            <div>
              <label htmlFor="motDePasse" className="block font-bold">
                Mot de passe
              </label>
              <input
                id="motDePasse"
                name="motDePasse"
                type="password"
                required
                autoComplete="current-password"
                className="mt-s-2 min-h-[52px] w-full rounded-champ border-2 border-gris-200 px-s-4 outline-none focus:border-rose-600"
              />
            </div>
            <button
              type="submit"
              className="flex min-h-vote w-full items-center justify-center rounded-pilule bg-rose-500 font-bold uppercase tracking-wide text-white"
            >
              Se connecter
            </button>
          </form>
        )}

        <p className="mt-s-6 text-petit text-gris-600">
          Accès réservé à l’équipe ENTREPRISE GOULI-CO. Toutes les actions sensibles sont tracées au
          journal d’audit.
        </p>
      </div>
    </div>
  );
}
