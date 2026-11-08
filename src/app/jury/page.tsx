import type { Metadata } from 'next';
import Link from 'next/link';
import { CONTACT } from '@/lib/contact';

export const metadata: Metadata = {
  title: 'Espace jury',
  robots: { index: false, follow: false },
};

/** L'espace jury complet arrive au lot 4. Cette page existe dès maintenant
 *  parce que le pied de page y renvoie : mieux vaut une explication qu'un 404.
 *  Elle dit déjà la vérité du dispositif final — l'accès se fait par lien
 *  d'invitation, il n'y a pas de formulaire d'inscription. */
export default function PageJury() {
  return (
    <main className="conteneur flex min-h-[70vh] max-w-[560px] flex-col justify-center py-s-16">
      <p className="surtitre text-rose-600">Accès réservé</p>
      <h1 className="mt-s-3 font-display text-display-m">Espace jury</h1>
      <p className="mt-s-5 text-corps-l text-encre2">
        L’accès se fait par un lien d’invitation personnel, envoyé par l’organisateur à chaque
        membre du jury. Il n’y a pas d’inscription libre.
      </p>
      <p className="mt-s-4 text-gris-600">
        Vous êtes juré et vous n’avez pas reçu votre lien, ou il a expiré ? Écrivez-nous au{' '}
        <a
          href={`tel:${CONTACT.whatsapp.replace(/\s/g, '')}`}
          className="font-bold text-rose-600 underline"
        >
          {CONTACT.whatsapp}
        </a>
        .
      </p>
      <p className="mt-s-8">
        <Link href="/" className="font-bold text-rose-600 underline">
          Revenir à l’accueil
        </Link>
      </p>
    </main>
  );
}
