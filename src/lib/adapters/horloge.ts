import type { Clock } from './ports';

/** L'horloge est injectée partout où une règle dépend du temps — « un vote par
 *  jour », expiration d'un code, fenêtre de vote — pour que ces règles soient
 *  testables sans attendre. */
export class HorlogeSysteme implements Clock {
  readonly nom = 'systeme';
  maintenant() {
    return new Date();
  }
}

export class HorlogeFixe implements Clock {
  readonly nom = 'fixe';
  constructor(private instant: Date) {}
  maintenant() {
    return new Date(this.instant);
  }
  avancer(millisecondes: number) {
    this.instant = new Date(this.instant.getTime() + millisecondes);
  }
  regler(instant: Date) {
    this.instant = new Date(instant);
  }
}
