import type { CaptchaVerifier } from './ports';

/** En développement, aucun captcha : le parcours doit rester recettable sans
 *  compte Cloudflare. Turnstile prend la place en production. */
export class AlwaysPassCaptcha implements CaptchaVerifier {
  readonly nom = 'pass';
  async verifier(): Promise<boolean> {
    return true;
  }
}

/** Cloudflare Turnstile.
 *
 *  Le widget tourne dans le navigateur et pose un jeton dans le formulaire ;
 *  on le fait valider ici, côté serveur. Valider côté client ne vaudrait rien :
 *  n'importe qui enverrait le formulaire sans passer par le widget.
 *
 *  **Ce que ce captcha protège, et ce qu'il ne protège pas.** Il juge les
 *  requêtes venues d'un navigateur qui exécute JavaScript. Le vote fonctionne
 *  aussi sans script — c'est une exigence du projet, pour les terminaux
 *  modestes — et par ce chemin il n'y a pas de jeton Turnstile à produire.
 *  Ce qui tient ce chemin-là, c'est le **jeton de vote**
 *  (`modules/vote/jeton-vote.ts`) : il lie la voix à la page qui l'a demandée,
 *  pour l'appareil qui l'a demandée. Les deux sont complémentaires ; le second
 *  est le plus important.
 */
export class TurnstileCaptcha implements CaptchaVerifier {
  readonly nom = 'turnstile';

  constructor(private readonly secret: string) {}

  async verifier(jeton: string | null, ip?: string): Promise<boolean> {
    // Pas de jeton : la requête ne vient pas du widget. Ce n'est pas forcément
    // une fraude — un navigateur sans JavaScript en est incapable — donc on
    // répond « non vérifié » et c'est l'appelant qui décide quoi en faire.
    if (!jeton) return false;

    const corps = new URLSearchParams({ secret: this.secret, response: jeton });
    if (ip) corps.set('remoteip', ip);

    try {
      const reponse = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: corps,
        // Le soir de la finale, un service tiers lent ne doit pas faire
        // attendre une votante : au-delà de cinq secondes, on abandonne.
        signal: AbortSignal.timeout(5_000),
      });
      const verdict = (await reponse.json()) as { success?: boolean };
      return verdict.success === true;
    } catch {
      // Turnstile injoignable. On renvoie « non vérifié » plutôt que de
      // laisser passer : c'est à l'appelant de choisir entre refuser et
      // retomber sur les autres garde-fous.
      return false;
    }
  }
}
