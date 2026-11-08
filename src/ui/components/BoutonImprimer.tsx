'use client';

import { Printer } from 'lucide-react';

/** Sans JavaScript, le bouton disparaît : le navigateur sait imprimer tout
 *  seul, et un bouton mort vaut moins qu'un bouton absent. */
export function BoutonImprimer() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex min-h-cible items-center gap-s-2 rounded-pilule border-2 border-gris-200 px-s-5 font-bold hover:border-noir print:hidden"
    >
      <Printer size={18} strokeWidth={2} aria-hidden="true" />
      Imprimer
    </button>
  );
}
