import type { RateLimiter, VerdictLimite } from './ports';

type Fenetre = { horodatages: number[] };

/** Limiteur en mémoire, suffisant en développement et pour les tests.
 *  En production, Upstash prend le relais : une seule instance ne peut pas
 *  protéger plusieurs fonctions serverless. */
export class MemoryRateLimiter implements RateLimiter {
  readonly nom = 'memory';
  private fenetres = new Map<string, Fenetre>();

  private nettoyer(cle: string, fenetreSecondes: number): Fenetre {
    const limite = Date.now() - fenetreSecondes * 1000;
    const f = this.fenetres.get(cle) ?? { horodatages: [] };
    f.horodatages = f.horodatages.filter((t) => t > limite);
    this.fenetres.set(cle, f);
    return f;
  }

  private attente(f: Fenetre, fenetreSecondes: number): number {
    const plusAncien = f.horodatages[0];
    return plusAncien
      ? Math.max(0, Math.ceil((plusAncien + fenetreSecondes * 1000 - Date.now()) / 1000))
      : 0;
  }

  /** `autorise` dit si CETTE demande passe, pas s'il reste du budget après :
   *  confondre les deux revient à refuser la dernière demande autorisée. */
  async consommer(cle: string, limite: number, fenetreSecondes: number): Promise<VerdictLimite> {
    const f = this.nettoyer(cle, fenetreSecondes);
    if (f.horodatages.length >= limite) {
      return { autorise: false, restant: 0, reinitialiseDans: this.attente(f, fenetreSecondes) };
    }
    f.horodatages.push(Date.now());
    return {
      autorise: true,
      restant: Math.max(0, limite - f.horodatages.length),
      reinitialiseDans: this.attente(f, fenetreSecondes),
    };
  }

  async consulter(cle: string, limite: number, fenetreSecondes: number): Promise<VerdictLimite> {
    const f = this.nettoyer(cle, fenetreSecondes);
    const restant = Math.max(0, limite - f.horodatages.length);
    return { autorise: restant > 0, restant, reinitialiseDans: this.attente(f, fenetreSecondes) };
  }

  /** Réservé aux tests. */
  vider() {
    this.fenetres.clear();
  }
}
