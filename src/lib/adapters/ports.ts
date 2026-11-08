/** Les frontières du système avec le monde extérieur.
 *
 *  Le code métier ne connaît que ces interfaces. En local, chaque port a une
 *  implémentation qui ne contacte aucun service : le site tourne entièrement hors
 *  ligne. En production, on change d'implémentation par variable d'environnement.
 *  Aucun `fetch` vers un service tiers n'est autorisé hors de ce dossier
 *  (vérifié par `pnpm verif-adapters`).
 */

export type CanalOtp = 'whatsapp' | 'sms';

export type ResultatEnvoiOtp = {
  envoye: boolean;
  canal: CanalOtp;
  reference?: string;
  coutUnitaire?: number;
  /** Renseigné quand l'envoi échoue : sert à décider du repli. */
  erreur?: 'numero_injoignable' | 'quota_fournisseur' | 'service_indisponible';
};

export interface OtpSender {
  readonly nom: string;
  envoyer(options: {
    e164: string;
    code: string;
    canal: CanalOtp;
    prenomCandidate: string;
  }): Promise<ResultatEnvoiOtp>;
}

export type VerdictLimite = {
  autorise: boolean;
  restant: number;
  /** Secondes avant que la limite ne se libère. */
  reinitialiseDans: number;
};

export interface RateLimiter {
  readonly nom: string;
  /** Consomme un jeton sur une clé donnée. */
  consommer(cle: string, limite: number, fenetreSecondes: number): Promise<VerdictLimite>;
  /** Lit l'état sans consommer. */
  consulter(cle: string, limite: number, fenetreSecondes: number): Promise<VerdictLimite>;
}

export interface CounterStore {
  readonly nom: string;
  incrementer(participationId: string): Promise<number>;
  lire(participationId: string): Promise<number>;
  lirePlusieurs(participationIds: string[]): Promise<Record<string, number>>;
}

export interface CaptchaVerifier {
  readonly nom: string;
  verifier(jeton: string | null, ip?: string): Promise<boolean>;
}

export type Visibilite = 'public' | 'prive';

export interface FileStorage {
  readonly nom: string;
  /** `prive` est réservé aux pièces d'identité : jamais servi par le site public. */
  enregistrer(
    chemin: string,
    contenu: Buffer | Uint8Array,
    options: { visibilite: Visibilite; typeMime: string },
  ): Promise<{ reference: string; url?: string }>;
  lire(reference: string): Promise<Buffer>;
  supprimer(reference: string): Promise<void>;
}

export interface Mailer {
  readonly nom: string;
  envoyer(options: {
    destinataire: string;
    sujet: string;
    html: string;
    texte?: string;
  }): Promise<{ envoye: boolean; reference?: string }>;
}

export interface Analytics {
  readonly nom: string;
  /** Jamais de donnée personnelle : ni numéro, ni identifiant de votant. */
  evenement(nom: string, proprietes?: Record<string, string | number | boolean>): void;
}

export interface Clock {
  readonly nom: string;
  maintenant(): Date;
}
