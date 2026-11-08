import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ficheParSlug } from '@/modules/candidates/requetes';
import { MESSAGES, messageErreur } from '@/modules/vote/messages';

export const metadata: Metadata = { title: 'Ton numéro', robots: { index: false } };

/** Étape 1 du parcours sans JavaScript.
 *  Avec JavaScript, cette page n'est jamais atteinte : la modale fait la même
 *  chose sans quitter la fiche. Les deux appellent le même service. */
export default async function PageNumero({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ e?: string; canal?: string }>;
}) {
  const { slug } = await params;
  const { e, canal } = await searchParams;
  const fiche = await ficheParSlug(slug);
  if (!fiche) notFound();

  const erreur = messageErreur(e, { categorie: fiche.categorie.nom });

  return (
    <div className="conteneur max-w-[520px] py-s-10">
      <p className="surtitre text-rose-600">
        Vote pour {fiche.prenom} · {fiche.categorie.nom}
      </p>
      <h1 className="mt-s-2 font-display text-display-m">{MESSAGES.titreNumero}</h1>

      {erreur && (
        <p role="alert" className="mt-s-4 rounded-champ bg-alerte-50 p-s-3 text-alerte-900">
          {erreur}
        </p>
      )}

      <form method="post" action={`/vote/${slug}/numero/envoyer`} className="mt-s-6">
        {canal === 'sms' && <input type="hidden" name="canal" value="sms" />}
        <label htmlFor="numero" className="block font-bold">
          {MESSAGES.libelleNumero}
        </label>
        <div className="mt-s-2 flex items-center rounded-champ border-2 border-gris-200 focus-within:border-rose-600">
          <span className="pl-s-4 font-bold text-gris-600">+225</span>
          <input
            id="numero"
            name="numero"
            inputMode="numeric"
            autoComplete="tel-national"
            required
            placeholder="07 07 12 34 56"
            className="min-h-[56px] w-full rounded-champ bg-transparent px-s-3 text-corps-l outline-none"
          />
        </div>
        <p className="mt-s-3 text-petit text-gris-600">
          {!fiche.edition.exigeOtp
            ? MESSAGES.aideSansCode
            : canal === 'sms'
              ? 'Gratuit. On t’envoie un code à 6 chiffres par SMS.'
              : MESSAGES.aideGratuite}
        </p>

        <button
          type="submit"
          data-cta
          className="mt-s-5 flex min-h-vote w-full items-center justify-center rounded-pilule bg-rose-500 font-bold uppercase tracking-wide text-white"
        >
          {fiche.edition.exigeOtp ? MESSAGES.actionRecevoirCode : MESSAGES.voterPour(fiche.prenom)}
        </button>
      </form>

      <details className="mt-s-6 text-petit">
        <summary className="cursor-pointer font-bold text-rose-600">{MESSAGES.pourquoiNumero}</summary>
        <p className="mt-s-2 text-gris-600">{MESSAGES.reponsePourquoiNumero}</p>
      </details>

      <p className="mt-s-8">
        <Link href={`/vote/${slug}`} className="font-bold text-gris-600 underline">
          Revenir à la fiche de {fiche.prenom}
        </Link>
      </p>
    </div>
  );
}
