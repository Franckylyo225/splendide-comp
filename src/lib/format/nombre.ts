/** Typographie des nombres hors montants. Même règle que les montants
 *  (brief §11.4) : groupes de trois séparés par une espace insécable, jamais
 *  de forme abrégée. « 1 248 », jamais « 1,2 k ».
 *
 *  Un compteur de voix est lu par des gens qui comptent les leurs : « 1,2 k »
 *  leur cacherait précisément ce qu'ils viennent vérifier. */

const INSECABLE = ' ';

/** Groupe un entier par milliers. */
export function formatNombre(n: number): string {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, INSECABLE);
}

/** « 1 voix », « 1 248 voix ». Pas d'accord à gérer : « voix » est invariable. */
export function formatVoix(n: number): string {
  return `${formatNombre(n)} voix`;
}
