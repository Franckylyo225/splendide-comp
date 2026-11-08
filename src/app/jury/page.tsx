import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { CONTACT, lienWhatsApp } from '@/lib/contact';
import { sessionJure, INACTIVITE_SECONDES } from '@/modules/jury/session';
import { getEditionCourante } from '@/modules/edition/courante';

export const metadata: Metadata = { title: 'Espace jury', robots: { index: false } };

/** Connexion du jury : une adresse e-mail, un lien. Pas de mot de passe. */
export default async function PageConnexionJury({
  searchParams,
}: {
  searchParams: Promise<{ envoye?: string; e?: string }>;
}) {
  if (await sessionJure()) redirect('/jury/liste');

  const { envoye, e } = await searchParams;
  const edition = await getEditionCourante();

  return (
    <div className="conteneur flex min-h-[70vh] max-w-[520px] flex-col justify-center py-s-12">
      <p className="surtitre text-rose-600">Accès réservé au jury</p>
      <h1 className="mt-s-3 font-display text-display-m">
        Espace jury{edition ? ` ${edition.annee}` : ''}
      </h1>

      {envoye ? (
        <div className="mt-s-6 rounded-bloc bg-succes-50 p-s-6">
          <p className="font-bold text-succes-900">Si cette adresse fait partie du jury, un lien vient de partir.</p>
          <p className="mt-s-2 text-succes-900">
            Ouvrez-le depuis cet appareil. Il fonctionne une seule fois et expire dans 30 minutes.
          </p>
        </div>
      ) : (
        <>
          <p className="mt-s-4 text-corps-l text-encre2">
            Saisissez l’adresse e-mail communiquée à l’organisation. Nous vous envoyons un lien de
            connexion.
          </p>

          {e && (
            <p role="alert" className="mt-s-5 rounded-champ bg-alerte-50 p-s-3 text-alerte-900">
              {e === 'lien_invalide'
                ? 'Ce lien n’est plus valable. Demandez-en un nouveau.'
                : 'Une adresse e-mail est nécessaire.'}
            </p>
          )}

          <form method="post" action="/jury/demander" className="mt-s-6">
            <label htmlFor="email" className="block font-bold">
              Adresse e-mail
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              className="mt-s-2 min-h-[56px] w-full rounded-champ border-2 border-gris-200 bg-white px-s-4 text-corps-l outline-none focus:border-rose-600"
            />
            <button
              type="submit"
              className="mt-s-5 flex min-h-vote w-full items-center justify-center rounded-pilule bg-rose-500 font-bold uppercase tracking-wide text-white"
            >
              Recevoir mon lien de connexion
            </button>
          </form>

          <p className="mt-s-4 text-petit text-gris-600">
            Le lien fonctionne une seule fois. Déconnexion automatique après{' '}
            {INACTIVITE_SECONDES / 3600} h d’inactivité ; vos brouillons sont enregistrés.
          </p>
        </>
      )}

      <p className="mt-s-10 text-petit text-gris-600">
        Un souci d’accès ?{' '}
        <a href={lienWhatsApp('Bonjour, je suis juré(e) et je ne parviens pas à me connecter.')} className="font-bold text-rose-600 underline">
          Écrire à l’organisation
        </a>{' '}
        · {CONTACT.whatsapp}
      </p>
    </div>
  );
}
