import Link from 'next/link';
import { MessageCircle } from 'lucide-react';
import { lienWhatsApp } from '@/lib/contact';

/** Page d'attente pour une section du site qui n'est pas encore construite.
 *  Elle remplace un 404 sur une entrée de navigation : le visiteur comprend ce
 *  qui arrive et garde un chemin pour nous joindre. À supprimer au lot 6. */
export function SectionEnPreparation({
  titre,
  explication,
  messageWhatsApp,
  liens = [],
}: {
  titre: string;
  explication: string;
  messageWhatsApp: string;
  liens?: { href: string; libelle: string }[];
}) {
  return (
    <div className="conteneur py-s-16 md:py-s-24">
      <p className="surtitre text-rose-600">En préparation</p>
      <h1 className="mt-s-3 font-display text-display-l">{titre}</h1>
      <p className="mesure mt-s-5 text-corps-l text-encre2">{explication}</p>

      <div className="mt-s-8 flex flex-wrap gap-s-4">
        <a
          href={lienWhatsApp(messageWhatsApp)}
          data-cta
          className="inline-flex min-h-vote items-center gap-s-2 rounded-pilule bg-wa px-s-8 font-bold uppercase tracking-wide text-noir"
        >
          <MessageCircle size={20} strokeWidth={2} aria-hidden="true" />
          Nous écrire sur WhatsApp
        </a>
        {liens.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="inline-flex min-h-vote items-center rounded-pilule border-2 border-noir px-s-8 font-bold uppercase tracking-wide"
          >
            {l.libelle}
          </Link>
        ))}
      </div>
    </div>
  );
}
