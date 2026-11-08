import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Heart } from 'lucide-react';
import { env } from '@/lib/env';
import { ficheParSlug } from '@/modules/candidates/requetes';
import { MESSAGES } from '@/modules/vote/messages';

export const metadata: Metadata = { title: 'Merci pour ton vote', robots: { index: false } };

/** Étape 3 : confirmation. Elle existe en page pour le parcours sans
 *  JavaScript ; avec JavaScript, la modale affiche le même contenu. */
export default async function PageMerci({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const fiche = await ficheParSlug(slug);
  if (!fiche) notFound();

  const lien = `${env.APP_URL}/vote/${slug}`;

  return (
    <div className="conteneur max-w-[520px] py-s-12 text-center">
      <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-pilule bg-rose-50">
        <Heart size={36} strokeWidth={2} fill="currentColor" className="text-rose-500" aria-hidden="true" />
      </span>

      <h1 className="mt-s-6 font-display text-display-m">{MESSAGES.merci}</h1>
      <p className="mt-s-3 text-corps-l">{MESSAGES.voteEnregistrePour(fiche.prenom)}</p>
      <p className="mt-s-2 text-petit text-gris-600">{MESSAGES.reviensDemain}</p>

      <a
        href={`https://wa.me/?text=${encodeURIComponent(MESSAGES.messagePartage(fiche.prenom, lien))}`}
        data-cta
        className="mt-s-8 flex min-h-vote w-full items-center justify-center rounded-pilule bg-wa font-bold uppercase tracking-wide text-noir"
        rel="noreferrer"
      >
        {MESSAGES.partagerWhatsApp}
      </a>

      <p className="mt-s-5">
        <Link
          href={`/edition/${fiche.edition.annee}/finalistes`}
          className="font-bold text-rose-600 underline"
        >
          Voir les autres finalistes
        </Link>
      </p>
    </div>
  );
}
