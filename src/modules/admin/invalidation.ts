import { revalidateTag } from 'next/cache';

/** Le site public lit des données mises en cache. Dès qu'une écriture du
 *  back-office change ce qui est affiché, on invalide les balises concernées :
 *  sans cela, l'équipe changerait la phase et ne verrait rien bouger pendant
 *  une minute, ce qui pousse à cliquer deux fois. */
export function invaliderEdition() {
  for (const balise of ['edition', 'finalistes', 'contenus', 'partenaires', 'resultats']) {
    revalidateTag(balise);
  }
}

export function invaliderCandidate(slug: string) {
  revalidateTag(`candidate:${slug}`);
  revalidateTag('finalistes');
}
