import type { Analytics } from './ports';

/** Aucune mesure en développement. Plausible, sans cookie, prend la place en
 *  production (brief §13.3). */
export class NoopAnalytics implements Analytics {
  readonly nom = 'noop';
  evenement(): void {}
}
