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

  private verdict(f: Fenetre, limite: number, fenetreSecondes: number): VerdictLimite {
    const restant = Math.max(0, limite - f.horodatages.length);
    const plusAncien = f.horodatages[0];
    return {
      autorise: restant > 0,
      restant,
      reinitialiseDans: plusAncien
        ? Math.max(0, Math.ceil((plusAncien + fenetreSecondes * 1000 - Date.now()) / 1000))
        : 0,
    };
  }

  async consommer(cle: string, limite: number, fenetreSecondes: number): Promise<VerdictLimite> {
    const f = this.nettoyer(cle, fenetreSecondes);
    if (f.horodatages.length >= limite) return this.verdict(f, limite, fenetreSecondes);
    f.horodatages.push(Date.now());
    return this.verdict(f, limite, fenetreSecondes);
  }

  async consulter(cle: string, limite: number, fenetreSecondes: number): Promise<VerdictLimite> {
    return this.verdict(this.nettoyer(cle, fenetreSecondes), limite, fenetreSecondes);
  }

  /** Réservé aux tests. */
  vider() {
    this.fenetres.clear();
  }
}
