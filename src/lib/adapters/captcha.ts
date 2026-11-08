import type { CaptchaVerifier } from './ports';

/** En développement, aucun captcha : le parcours doit rester recettable sans
 *  compte Cloudflare. Turnstile prend la place en production. */
export class AlwaysPassCaptcha implements CaptchaVerifier {
  readonly nom = 'pass';
  async verifier(): Promise<boolean> {
    return true;
  }
}
