import { Heart } from 'lucide-react';
import { formatVoix } from '@/lib/format/nombre';

/** Le compteur de voix du public.
 *
 *  Deux formes, et la différence tient à ce qu'on peut comparer :
 *
 *  — Sur une carte, **le nombre seul**. La liste des finalistes mélange les
 *    catégories depuis qu'elle n'a plus d'onglets, et le classement, lui,
 *    reste par catégorie. Une barre dont l'échelle changerait d'une carte à
 *    l'autre — deux Diplômées d'un côté, quinze Autodidactes de l'autre —
 *    ferait paraître énorme une poignée de voix et minuscule une avance
 *    réelle. Le nombre, lui, ne ment jamais.
 *
 *  — Sur une fiche, **le nombre, une part et une barre**. Là, une seule
 *    catégorie est en jeu et l'étiquette la nomme : la part se lit sans
 *    arithmétique et sans ambiguïté.
 *
 *  Ni l'une ni l'autre n'affiche de rang. Le score final n'est pas le nombre
 *  de voix : le jury en porte une part, fixée dans les réglages de l'édition.
 *  Annoncer « 2e » pendant le vote serait annoncer un résultat qui n'est pas
 *  encore calculé. */

/** Forme compacte, pour une carte. */
export function CompteurVoixCarte({ voix }: { voix: number }) {
  return (
    <p className="flex items-center gap-s-2 text-petit font-bold text-gris-600">
      <Heart size={15} strokeWidth={2.5} aria-hidden="true" className="text-rose-500" />
      {formatVoix(voix)}
    </p>
  );
}

type PropsFiche = {
  voix: number;
  /** Total des voix de sa catégorie, elle comprise. Zéro si personne n'a
   *  encore voté : la part n'existe alors pas, on ne divise pas par zéro. */
  totalCategorie: number;
  categorie: string;
};

/** Forme détaillée, pour une fiche. */
export function CompteurVoixFiche({ voix, totalCategorie, categorie }: PropsFiche) {
  const part = totalCategorie > 0 ? Math.round((voix / totalCategorie) * 100) : null;

  return (
    <div className="rounded-bloc border-2 border-gris-200 bg-gris-50 p-s-4">
      <p className="flex items-baseline gap-s-2">
        <Heart size={20} strokeWidth={2.5} aria-hidden="true" className="text-rose-500" />
        <span className="font-display text-display-s">{formatVoix(voix)}</span>
      </p>

      {part !== null && (
        <>
          {/* La barre ne porte aucune information que le texte ne porte pas :
              un lecteur d'écran lit la part juste en dessous. */}
          <div className="mt-s-3 h-2 overflow-hidden rounded-pilule bg-gris-200" aria-hidden="true">
            <div className="h-full rounded-pilule bg-rose-500" style={{ width: `${part}%` }} />
          </div>
          <p className="mt-s-2 text-petit text-gris-600">
            {part} % des voix {categorie}
          </p>
        </>
      )}
    </div>
  );
}
