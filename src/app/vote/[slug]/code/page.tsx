import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ficheParSlug } from '@/modules/candidates/requetes';
import { MESSAGES, messageErreur } from '@/modules/vote/messages';
import { intentionCourante } from '@/modules/vote/session';

export const metadata: Metadata = { title: 'Entre le code reçu', robots: { index: false } };

/** Étape 2 du parcours sans JavaScript. */
export default async function PageCode({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ e?: string; essais?: string }>;
}) {
  const { slug } = await params;
  const { e, essais } = await searchParams;
  const fiche = await ficheParSlug(slug);
  if (!fiche) notFound();

  const intention = await intentionCourante();
  if (!intention || intention.slug !== slug) redirect(`/vote/${slug}/numero`);

  const erreur = messageErreur(e, {
    categorie: fiche.categorie.nom,
    essais: essais ? Number(essais) : undefined,
  });

  return (
    <div className="conteneur max-w-[520px] py-s-10">
      <p className="surtitre text-rose-600">
        Vote pour {fiche.prenom} · {fiche.categorie.nom}
      </p>
      <h1 className="mt-s-2 font-display text-display-m">{MESSAGES.titreCode}</h1>
      <p className="mt-s-3 text-petit text-gris-600">
        {MESSAGES.envoyeSur(intention.canal === 'sms' ? 'SMS' : 'WhatsApp', intention.numeroMasque)}
      </p>

      {erreur && (
        <p role="alert" className="mt-s-4 rounded-champ bg-alerte-50 p-s-3 text-alerte-900">
          {erreur}
        </p>
      )}

      <form method="post" action={`/vote/${slug}/code/verifier`} className="mt-s-6">
        <label htmlFor="code" className="block font-bold">
          Code à six chiffres
        </label>
        <input
          id="code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          required
          placeholder="000000"
          className="mt-s-2 min-h-[64px] w-full rounded-champ border-2 border-gris-200 text-center font-display text-display-s tracking-[0.3em] outline-none focus:border-rose-600"
        />

        <button
          type="submit"
          data-cta
          className="mt-s-5 flex min-h-vote w-full items-center justify-center rounded-pilule bg-rose-500 font-bold uppercase tracking-wide text-white"
        >
          {MESSAGES.actionValider}
        </button>
      </form>

      <div className="mt-s-6 flex flex-wrap gap-s-5 text-petit">
        {/* Sans JavaScript, le numéro n'est pas conservé : les deux replis
            repassent par la saisie, l'un en demandant un SMS. */}
        <Link
          href={`/vote/${slug}/numero?canal=sms`}
          className="min-h-cible font-bold text-rose-600 underline"
        >
          {MESSAGES.recevoirParSms}
        </Link>
        <Link href={`/vote/${slug}/numero`} className="min-h-cible font-bold text-rose-600 underline">
          {MESSAGES.changerDeNumero}
        </Link>
      </div>
    </div>
  );
}
