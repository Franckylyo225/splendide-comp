import Link from 'next/link';
import { MessageCircle } from 'lucide-react';
import { lienWhatsApp } from '@/lib/contact';

/** Corps d'une section du site qui n'est pas encore construite.
 *  Le titre est porté par le bandeau de la page : ici, seulement l'explication
 *  et les chemins de sortie. À supprimer au lot 6. */
export function SectionEnPreparation({
  explication,
  messageWhatsApp,
  liens = [],
}: {
  explication: string;
  messageWhatsApp: string;
  liens?: { href: string; libelle: string }[];
}) {
  return (
    <div className="conteneur py-s-16">
      <p className="mesure text-corps-l text-encre2">{explication}</p>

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
