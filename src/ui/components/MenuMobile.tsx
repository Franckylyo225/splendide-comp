'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';

/** Le menu de téléphone, et sa fermeture.
 *
 *  Le menu reste un `<details>` : il s'ouvre et se ferme sans JavaScript, et
 *  c'est ce qui compte sur un réseau ivoirien. Mais l'en-tête vit dans la mise
 *  en page commune, donc il n'est jamais remonté d'une page à l'autre : après
 *  un clic sur un lien, Next remplace le contenu **sous** un menu resté
 *  ouvert, qui masque alors la page qu'on vient de demander.
 *
 *  Sans JavaScript le défaut n'existe pas — chaque lien recharge la page
 *  entière, et le `<details>` repart fermé. Ce composant ne fait donc
 *  qu'ajouter ce que la navigation douce a retiré : il referme le menu quand
 *  l'adresse change, et sur la touche Échap, qu'un menu ne devrait jamais
 *  ignorer.
 */
export function MenuMobile({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const chemin = usePathname();

  useEffect(() => {
    // Au premier rendu le menu est déjà fermé : cette ligne ne coûte rien.
    // Aux suivants, elle referme celui que la navigation a laissé ouvert.
    if (ref.current) ref.current.open = false;
  }, [chemin]);

  useEffect(() => {
    function surTouche(e: KeyboardEvent) {
      if (e.key === 'Escape' && ref.current?.open) {
        ref.current.open = false;
        // Rendre le focus au bouton, sinon il reste dans un menu disparu.
        ref.current.querySelector('summary')?.focus();
      }
    }
    document.addEventListener('keydown', surTouche);
    return () => document.removeEventListener('keydown', surTouche);
  }, []);

  return (
    <details ref={ref} className={className}>
      {children}
    </details>
  );
}
