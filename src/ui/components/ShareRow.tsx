'use client';

import { useState } from 'react';
import { Link2, MessageCircle } from 'lucide-react';
import { IconeFacebook } from '@/ui/primitives/IconesReseaux';

type Props = { lien: string; prenom: string; messagePret: string };

/** Partage.
 *  Les deux premiers boutons sont de vrais liens : ils fonctionnent sans
 *  JavaScript, ce qui compte parce que le partage est le moteur de la
 *  campagne. Seule la copie du lien demande du script, et elle se replie sur
 *  un champ sélectionnable. */
export function ShareRow({ lien, prenom, messagePret }: Props) {
  const [copie, setCopie] = useState(false);

  const partagerNatif = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: `Vote pour ${prenom}`, text: messagePret, url: lien });
        return true;
      } catch {
        return false;
      }
    }
    return false;
  };

  const copier = async () => {
    if (await partagerNatif()) return;
    try {
      await navigator.clipboard.writeText(lien);
      setCopie(true);
      setTimeout(() => setCopie(false), 1500);
    } catch {
      window.prompt('Copie ce lien :', lien);
    }
  };

  return (
    <div className="flex flex-wrap gap-s-3">
      <a
        href={`https://wa.me/?text=${encodeURIComponent(messagePret)}`}
        className="inline-flex min-h-cible-candidate items-center gap-s-2 rounded-pilule bg-wa px-s-6 font-bold text-noir"
        rel="noreferrer"
      >
        <MessageCircle size={20} strokeWidth={2} aria-hidden="true" />
        Partager sur WhatsApp
      </a>

      <a
        href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(lien)}`}
        className="inline-flex min-h-cible-candidate items-center gap-s-2 rounded-pilule border-2 border-gris-200 px-s-6 font-bold text-noir hover:border-noir"
        rel="noreferrer"
      >
        <IconeFacebook className="h-5 w-5" />
        Facebook
      </a>

      <button
        type="button"
        onClick={copier}
        className="inline-flex min-h-cible-candidate items-center gap-s-2 rounded-pilule border-2 border-gris-200 px-s-6 font-bold text-noir hover:border-noir"
      >
        <Link2 size={20} strokeWidth={2} aria-hidden="true" />
        <span aria-live="polite">{copie ? 'Lien copié !' : 'Copier le lien'}</span>
      </button>
    </div>
  );
}
