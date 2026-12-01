import { randomBytes } from 'node:crypto';
import { asc, eq, sql as raw } from 'drizzle-orm';
import { mailer, stockage } from '@/lib/adapters';
import { db } from '@/db/client';
import { journalAudit, utilisateurs } from '@/db/schema';
import { env } from '@/lib/env';
import { verifierImage } from '@/lib/securite/image';
import {
  codeTotpCorrect,
  genererSecretTotp,
  hacherMotDePasse,
  motDePasseCorrect,
  urlTotp,
  type Role,
} from './auth';

/** Comptes du back-office : son profil, ceux des autres, et l'état de la
 *  sécurité.
 *
 *  Trois règles tiennent tout l'écran :
 *   - on ne se retire jamais à soi-même le droit de revenir (ni son rôle, ni
 *     son accès, ni son compte) ;
 *   - il reste toujours au moins un super-admin actif, sinon plus personne ne
 *     peut rien configurer ;
 *   - supprimer un compte efface la personne, pas ses écritures. Aucune clé
 *     étrangère ne pointe vers `utilisateurs` : les consentements saisis, les
 *     votes invalidés, les résultats publiés gardent l'identifiant d'un compte
 *     disparu. Le journal d'audit enregistre donc nom, adresse et rôle **avant**
 *     la suppression, pour que la trace reste lisible. L'écran annonce ces
 *     écritures orphelines avant de confirmer, et propose la coupure d'accès,
 *     qui ne perd rien.
 */

export const ROLES: { cle: Role; libelle: string; detail: string }[] = [
  {
    cle: 'super_admin',
    libelle: 'Super-admin',
    detail: 'Tout : éditions, phases, votes, jury, résultats, comptes.',
  },
  {
    cle: 'editeur',
    libelle: 'Éditeur de contenus',
    detail: 'Contenus et candidates. Ne change ni la phase ni les votes.',
  },
  {
    cle: 'moderateur',
    libelle: 'Modérateur des votes',
    detail: 'Votes, anomalies, invalidations. Ne configure pas l’édition.',
  },
];

/** Longueur minimale d'un mot de passe du back-office. Douze caractères, pas
 *  de règle de composition : la longueur protège, les symboles obligatoires
 *  font surtout écrire le mot de passe sur un papier. */
export const LONGUEUR_MOT_DE_PASSE = 12;

/** Deux mégaoctets : une photo de profil s'affiche en 96 px de côté, et la
 *  moitié de l'équipe téléverse depuis un téléphone en 4G. */
export const PHOTO_MAX_OCTETS = 2 * 1024 * 1024;



export type Compte = {
  id: string;
  nom: string;
  email: string;
  role: Role;
  deuxFacteursActif: boolean;
  deuxFacteursPret: boolean;
  photoUrl: string | null;
  derniereConnexionLe: Date | null;
  desactiveLe: Date | null;
};

export type Retour = { ok: true; message: string } | { ok: false; message: string };

function normaliserEmail(valeur: string): string {
  return valeur.trim().toLowerCase();
}

function emailPlausible(valeur: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(valeur);
}

function verifierMotDePasse(motDePasse: string, email: string): string | null {
  if (motDePasse.length < LONGUEUR_MOT_DE_PASSE) {
    return `Le mot de passe doit faire au moins ${LONGUEUR_MOT_DE_PASSE} caractères.`;
  }
  if (normaliserEmail(motDePasse) === normaliserEmail(email)) {
    return 'Le mot de passe ne peut pas être l’adresse e-mail.';
  }
  return null;
}

/** Mot de passe provisoire lisible au téléphone : quatre groupes de quatre
 *  caractères, sans O/0, I/1 ni l, qu'on se relit mal. */
function motDePasseProvisoire(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const octets = randomBytes(16);
  const lettres = [...octets].map((o) => alphabet[o % alphabet.length]);
  return [0, 4, 8, 12].map((i) => lettres.slice(i, i + 4).join('')).join('-');
}

async function tracer(
  acteurId: string,
  action: string,
  cibleId: string,
  details?: Record<string, unknown>,
) {
  await db.execute(
    raw`select audit_append('admin'::acteur_audit, ${acteurId}, ${action}, 'utilisateur',
                            ${cibleId}, ${details ? JSON.stringify(details) : null}::jsonb)`,
  );
}

export async function listerComptes(): Promise<Compte[]> {
  const lignes = await db
    .select()
    .from(utilisateurs)
    .orderBy(asc(utilisateurs.desactiveLe), asc(utilisateurs.nom));

  return lignes.map((u) => ({
    id: u.id,
    nom: u.nom,
    email: u.email,
    role: u.role as Role,
    deuxFacteursActif: u.deuxFacteursActif,
    deuxFacteursPret: Boolean(u.deuxFacteursSecret),
    photoUrl: u.photoUrl,
    derniereConnexionLe: u.derniereConnexionLe,
    desactiveLe: u.desactiveLe,
  }));
}

export async function compteParId(id: string): Promise<Compte | null> {
  const [u] = await db.select().from(utilisateurs).where(eq(utilisateurs.id, id)).limit(1);
  if (!u) return null;
  return {
    id: u.id,
    nom: u.nom,
    email: u.email,
    role: u.role as Role,
    deuxFacteursActif: u.deuxFacteursActif,
    deuxFacteursPret: Boolean(u.deuxFacteursSecret),
    photoUrl: u.photoUrl,
    derniereConnexionLe: u.derniereConnexionLe,
    desactiveLe: u.desactiveLe,
  };
}

/** Le secret du second facteur, visible seulement tant qu'il n'est pas activé :
 *  après activation, il n'y a plus de raison de le réafficher. */
export async function secretAActiver(
  id: string,
): Promise<{ secret: string; url: string } | null> {
  const [u] = await db
    .select({
      email: utilisateurs.email,
      secret: utilisateurs.deuxFacteursSecret,
      actif: utilisateurs.deuxFacteursActif,
    })
    .from(utilisateurs)
    .where(eq(utilisateurs.id, id))
    .limit(1);
  if (!u?.secret || u.actif) return null;
  return { secret: u.secret, url: urlTotp(u.secret, u.email) };
}

/* ------------------------------------------------------------------ */
/* Mon profil                                                          */
/* ------------------------------------------------------------------ */

export async function modifierMonProfil(
  id: string,
  entree: { nom: string; email: string },
): Promise<Retour> {
  const nom = entree.nom.trim();
  const email = normaliserEmail(entree.email);

  if (nom.length < 2) return { ok: false, message: 'Le nom est trop court.' };
  if (!emailPlausible(email)) return { ok: false, message: 'Cette adresse e-mail n’est pas valide.' };

  const [prise] = await db
    .select({ id: utilisateurs.id })
    .from(utilisateurs)
    .where(eq(utilisateurs.email, email))
    .limit(1);
  if (prise && prise.id !== id) {
    return { ok: false, message: 'Cette adresse est déjà utilisée par un autre compte.' };
  }

  const avant = await compteParId(id);
  await db.update(utilisateurs).set({ nom, email }).where(eq(utilisateurs.id, id));
  await tracer(id, 'profil.modifie', id, {
    nom_avant: avant?.nom,
    email_change: avant?.email !== email,
  });

  return { ok: true, message: 'Profil à jour.' };
}

export async function changerMonMotDePasse(
  id: string,
  actuel: string,
  nouveau: string,
  confirmation: string,
): Promise<Retour> {
  const [u] = await db.select().from(utilisateurs).where(eq(utilisateurs.id, id)).limit(1);
  if (!u) return { ok: false, message: 'Compte introuvable.' };

  if (!(await motDePasseCorrect(actuel, u.motDePasseHash))) {
    return { ok: false, message: 'Le mot de passe actuel est faux.' };
  }
  if (nouveau !== confirmation) {
    return { ok: false, message: 'Les deux nouveaux mots de passe ne sont pas identiques.' };
  }
  const probleme = verifierMotDePasse(nouveau, u.email);
  if (probleme) return { ok: false, message: probleme };
  if (await motDePasseCorrect(nouveau, u.motDePasseHash)) {
    return { ok: false, message: 'Le nouveau mot de passe est l’ancien.' };
  }

  await db
    .update(utilisateurs)
    .set({ motDePasseHash: await hacherMotDePasse(nouveau) })
    .where(eq(utilisateurs.id, id));
  await tracer(id, 'profil.mot_de_passe_change', id);

  return { ok: true, message: 'Mot de passe changé.' };
}

/** Remplace sa photo de profil.
 *
 *  Le fichier passe par le port de stockage, jamais par le système de fichiers
 *  en direct : en local il atterrit dans `.dev/storage`, en production dans un
 *  bucket, et le reste du code n'a pas à le savoir. Le nom porte un horodatage,
 *  donc une URL ne change jamais de contenu et se met en cache sans limite. */
export async function changerPhoto(id: string, fichier: unknown): Promise<Retour> {
  const verdict = await verifierImage(fichier, PHOTO_MAX_OCTETS);
  if (!verdict.ok) return verdict;
  const { octets, format } = verdict;

  const [avant] = await db
    .select({ reference: utilisateurs.photoReference })
    .from(utilisateurs)
    .where(eq(utilisateurs.id, id))
    .limit(1);
  if (!avant) return { ok: false, message: 'Compte introuvable.' };

  const depot = await stockage.enregistrer(
    `avatars/${id}-${Date.now()}.${format.extension}`,
    octets,
    { visibilite: 'public', typeMime: format.type },
  );

  await db
    .update(utilisateurs)
    .set({ photoUrl: depot.url ?? null, photoReference: depot.reference })
    .where(eq(utilisateurs.id, id));

  // L'ancienne photo n'a plus de raison d'exister. Si l'effacement échoue, le
  // compte reste juste : on ne fait pas échouer un téléversement réussi pour
  // un fichier devenu orphelin.
  if (avant.reference) {
    await stockage.supprimer(avant.reference).catch(() => {});
  }

  await tracer(id, 'profil.photo_changee', id, { type: format.type, octets: octets.length });
  return { ok: true, message: 'Photo à jour.' };
}

export async function retirerPhoto(id: string): Promise<Retour> {
  const [avant] = await db
    .select({ reference: utilisateurs.photoReference, url: utilisateurs.photoUrl })
    .from(utilisateurs)
    .where(eq(utilisateurs.id, id))
    .limit(1);
  if (!avant) return { ok: false, message: 'Compte introuvable.' };
  if (!avant.url && !avant.reference) return { ok: true, message: 'Aucune photo à retirer.' };

  await db
    .update(utilisateurs)
    .set({ photoUrl: null, photoReference: null })
    .where(eq(utilisateurs.id, id));
  if (avant.reference) await stockage.supprimer(avant.reference).catch(() => {});

  await tracer(id, 'profil.photo_retiree', id);
  return { ok: true, message: 'Photo retirée.' };
}

/** Prépare un second facteur : fabrique le secret, sans l'activer. Tant qu'il
 *  n'est pas confirmé par un code, la connexion continue de fonctionner sans. */
export async function preparerDeuxFacteurs(id: string): Promise<Retour> {
  const [u] = await db
    .select({ actif: utilisateurs.deuxFacteursActif })
    .from(utilisateurs)
    .where(eq(utilisateurs.id, id))
    .limit(1);
  if (!u) return { ok: false, message: 'Compte introuvable.' };
  if (u.actif) return { ok: false, message: 'Le second facteur est déjà actif.' };

  await db
    .update(utilisateurs)
    .set({ deuxFacteursSecret: genererSecretTotp() })
    .where(eq(utilisateurs.id, id));

  return { ok: true, message: 'Clé prête : ajoutez-la à votre application, puis saisissez un code.' };
}

export async function activerDeuxFacteurs(id: string, code: string): Promise<Retour> {
  const [u] = await db
    .select({
      secret: utilisateurs.deuxFacteursSecret,
      actif: utilisateurs.deuxFacteursActif,
    })
    .from(utilisateurs)
    .where(eq(utilisateurs.id, id))
    .limit(1);
  if (!u?.secret) {
    return { ok: false, message: 'Aucune clé en attente : demandez-en une d’abord.' };
  }
  if (u.actif) return { ok: false, message: 'Le second facteur est déjà actif.' };
  if (!codeTotpCorrect(u.secret, code)) {
    return { ok: false, message: 'Code refusé. Vérifiez l’heure de votre téléphone, puis réessayez.' };
  }

  await db.update(utilisateurs).set({ deuxFacteursActif: true }).where(eq(utilisateurs.id, id));
  await tracer(id, 'deux_facteurs.active', id);

  return { ok: true, message: 'Second facteur actif. Il sera demandé à la prochaine connexion.' };
}

/** Désactiver demande le mot de passe : sinon une session volée suffirait à
 *  retirer la protection qu'elle vient de contourner. */
export async function desactiverDeuxFacteurs(id: string, motDePasse: string): Promise<Retour> {
  const [u] = await db.select().from(utilisateurs).where(eq(utilisateurs.id, id)).limit(1);
  if (!u) return { ok: false, message: 'Compte introuvable.' };
  if (!(await motDePasseCorrect(motDePasse, u.motDePasseHash))) {
    return { ok: false, message: 'Mot de passe faux : le second facteur reste actif.' };
  }

  await db
    .update(utilisateurs)
    .set({ deuxFacteursActif: false, deuxFacteursSecret: null })
    .where(eq(utilisateurs.id, id));
  await tracer(id, 'deux_facteurs.desactive', id, { role: u.role });

  return { ok: true, message: 'Second facteur désactivé.' };
}

/* ------------------------------------------------------------------ */
/* Les autres comptes                                                  */
/* ------------------------------------------------------------------ */

export type TracesCompte = {
  consentements: number;
  votesInvalides: number;
  anomaliesTraitees: number;
  demandesAssignees: number;
  resultatsPublies: number;
  lignesDeJournal: number;
};

/** Ce qu'un compte laisse derrière lui. Sert à prévenir avant de supprimer :
 *  ces écritures survivent, mais ne désigneront plus personne. */
export async function tracesDuCompte(id: string): Promise<TracesCompte> {
  // Les six colonnes qui portent un identifiant de compte, aucune n'étant une
  // clé étrangère : `acteur_id` du journal est même du texte, pas un uuid.
  const [l] = await db.execute<{
    consentements: number;
    votes: number;
    anomalies: number;
    demandes: number;
    resultats: number;
    journal: number;
  }>(raw`
    select
      (select count(*) from consentements where saisi_par = ${id})::int as consentements,
      (select count(*) from votes where invalide_par = ${id})::int as votes,
      (select count(*) from anomalies where traitee_par = ${id})::int as anomalies,
      (select count(*) from demandes where assignee_a = ${id})::int as demandes,
      (select count(*) from resultats where calcule_par = ${id})::int as resultats,
      (select count(*) from journal_audit where acteur_id = ${id})::int as journal`);

  return {
    consentements: Number(l?.consentements ?? 0),
    votesInvalides: Number(l?.votes ?? 0),
    anomaliesTraitees: Number(l?.anomalies ?? 0),
    demandesAssignees: Number(l?.demandes ?? 0),
    resultatsPublies: Number(l?.resultats ?? 0),
    lignesDeJournal: Number(l?.journal ?? 0),
  };
}

export async function creerCompte(
  entree: { nom: string; email: string; role: string; motDePasse: string },
  parId: string,
): Promise<Retour> {
  const nom = entree.nom.trim();
  const email = normaliserEmail(entree.email);

  if (nom.length < 2) return { ok: false, message: 'Le nom est trop court.' };
  if (!emailPlausible(email)) return { ok: false, message: 'Cette adresse e-mail n’est pas valide.' };
  if (!ROLES.some((r) => r.cle === entree.role)) return { ok: false, message: 'Rôle inconnu.' };
  const probleme = verifierMotDePasse(entree.motDePasse, email);
  if (probleme) return { ok: false, message: probleme };

  const [prise] = await db
    .select({ id: utilisateurs.id })
    .from(utilisateurs)
    .where(eq(utilisateurs.email, email))
    .limit(1);
  if (prise) return { ok: false, message: 'Un compte utilise déjà cette adresse.' };

  const [cree] = await db
    .insert(utilisateurs)
    .values({
      nom,
      email,
      role: entree.role as Role,
      motDePasseHash: await hacherMotDePasse(entree.motDePasse),
    })
    .returning({ id: utilisateurs.id });

  await tracer(parId, 'compte.cree', cree.id, { email, role: entree.role });

  return {
    ok: true,
    message: `Compte créé pour ${email}. Transmettez-lui son mot de passe de visu, pas par écrit.`,
  };
}

export async function changerRole(id: string, role: string, parId: string): Promise<Retour> {
  if (!ROLES.some((r) => r.cle === role)) return { ok: false, message: 'Rôle inconnu.' };
  if (id === parId) {
    return {
      ok: false,
      message: 'On ne change pas son propre rôle : demandez-le à un autre super-admin.',
    };
  }

  const cible = await compteParId(id);
  if (!cible) return { ok: false, message: 'Compte introuvable.' };
  if (cible.role === role) return { ok: true, message: 'Rôle inchangé.' };

  if (cible.role === 'super_admin' && (await dernierSuperAdmin(id))) {
    return { ok: false, message: 'C’est le dernier super-admin actif : son rôle ne peut pas changer.' };
  }

  await db.update(utilisateurs).set({ role: role as Role }).where(eq(utilisateurs.id, id));
  await tracer(parId, 'compte.role_change', id, { avant: cible.role, apres: role });

  return { ok: true, message: `${cible.nom} est désormais ${libelleRole(role)}.` };
}

export async function changerAcces(
  id: string,
  actif: boolean,
  parId: string,
): Promise<Retour> {
  if (id === parId) {
    return { ok: false, message: 'On ne désactive pas son propre compte.' };
  }

  const cible = await compteParId(id);
  if (!cible) return { ok: false, message: 'Compte introuvable.' };
  if (Boolean(cible.desactiveLe) === !actif) return { ok: true, message: 'Accès inchangé.' };

  if (!actif && cible.role === 'super_admin' && (await dernierSuperAdmin(id))) {
    return { ok: false, message: 'C’est le dernier super-admin actif : il ne peut pas être désactivé.' };
  }

  await db
    .update(utilisateurs)
    .set({ desactiveLe: actif ? null : new Date() })
    .where(eq(utilisateurs.id, id));
  await tracer(parId, actif ? 'compte.reactive' : 'compte.desactive', id, { email: cible.email });

  return {
    ok: true,
    message: actif ? `${cible.nom} peut se reconnecter.` : `${cible.nom} n’a plus accès au back-office.`,
  };
}

/** Réinitialise un mot de passe et envoie le provisoire par courriel : il ne
 *  s'affiche jamais à l'écran de celui qui le déclenche. En développement, le
 *  message est écrit dans `.dev/mail/`. */
export async function reinitialiserMotDePasse(id: string, parId: string): Promise<Retour> {
  const cible = await compteParId(id);
  if (!cible) return { ok: false, message: 'Compte introuvable.' };

  const provisoire = motDePasseProvisoire();
  await db
    .update(utilisateurs)
    .set({ motDePasseHash: await hacherMotDePasse(provisoire) })
    .where(eq(utilisateurs.id, id));

  await mailer.envoyer({
    destinataire: cible.email,
    sujet: 'Votre mot de passe provisoire — back-office Splendide Compétition',
    html: `<p>Bonjour ${cible.nom},</p>
<p>Votre mot de passe du back-office a été réinitialisé. Voici le mot de passe provisoire :</p>
<p style="font-size:20px;font-weight:bold;letter-spacing:2px">${provisoire}</p>
<p>Connectez-vous sur <a href="${env.APP_URL}/admin/connexion">${env.APP_URL}/admin/connexion</a>,
puis changez-le immédiatement depuis Paramètres → Mon profil.</p>`,
  });

  await tracer(parId, 'compte.mot_de_passe_reinitialise', id, { email: cible.email });

  return {
    ok: true,
    message: `Mot de passe provisoire envoyé à ${cible.email}. En développement, le message est dans .dev/mail/.`,
  };
}

/** Modification d'un compte par un super-admin : identité et rôle d'un coup.
 *  Le rôle suit les mêmes règles que `changerRole` — on ne touche pas au sien,
 *  et le dernier super-admin actif reste super-admin. */
export async function modifierCompte(
  id: string,
  entree: { nom: string; email: string; role: string },
  parId: string,
): Promise<Retour> {
  const nom = entree.nom.trim();
  const email = normaliserEmail(entree.email);

  const cible = await compteParId(id);
  if (!cible) return { ok: false, message: 'Compte introuvable.' };
  if (nom.length < 2) return { ok: false, message: 'Le nom est trop court.' };
  if (!emailPlausible(email)) return { ok: false, message: 'Cette adresse e-mail n’est pas valide.' };
  if (!ROLES.some((r) => r.cle === entree.role)) return { ok: false, message: 'Rôle inconnu.' };

  const [prise] = await db
    .select({ id: utilisateurs.id })
    .from(utilisateurs)
    .where(eq(utilisateurs.email, email))
    .limit(1);
  if (prise && prise.id !== id) {
    return { ok: false, message: 'Cette adresse est déjà utilisée par un autre compte.' };
  }

  const roleChange = entree.role !== cible.role;
  if (roleChange && id === parId) {
    return {
      ok: false,
      message: 'On ne change pas son propre rôle : demandez-le à un autre super-admin.',
    };
  }
  if (roleChange && cible.role === 'super_admin' && (await dernierSuperAdmin(id))) {
    return { ok: false, message: 'C’est le dernier super-admin actif : son rôle ne peut pas changer.' };
  }

  await db
    .update(utilisateurs)
    .set({ nom, email, role: entree.role as Role })
    .where(eq(utilisateurs.id, id));

  await tracer(parId, 'compte.modifie', id, {
    nom_avant: cible.nom,
    email_avant: cible.email !== email ? cible.email : undefined,
    role_avant: roleChange ? cible.role : undefined,
    role_apres: roleChange ? entree.role : undefined,
  });

  return {
    ok: true,
    message: roleChange
      ? `${nom} est à jour, et désormais ${libelleRole(entree.role)}.`
      : `${nom} est à jour.`,
  };
}

/** Suppression définitive. Le journal garde l'identité du compte — sinon ses
 *  écritures passées deviendraient illisibles — et la confirmation écrite est
 *  exigée, comme pour toute action sans retour. */
export async function supprimerCompte(
  id: string,
  confirmation: string,
  parId: string,
): Promise<Retour> {
  const cible = await compteParId(id);
  if (!cible) return { ok: false, message: 'Compte introuvable.' };

  if (id === parId) {
    return { ok: false, message: 'On ne supprime pas son propre compte.' };
  }
  if (cible.role === 'super_admin' && (await dernierSuperAdmin(id))) {
    return { ok: false, message: 'C’est le dernier super-admin actif : il ne peut pas être supprimé.' };
  }
  if (confirmation.trim().toUpperCase() !== 'SUPPRIMER') {
    return {
      ok: false,
      message: `Compte conservé : le mot SUPPRIMER n’a pas été saisi correctement.`,
    };
  }

  const traces = await tracesDuCompte(id);

  // Tracer d'abord : après la suppression, plus rien ne dirait qui c'était.
  await tracer(parId, 'compte.supprime', id, {
    nom: cible.nom,
    email: cible.email,
    role: cible.role,
    traces,
  });

  await db.delete(utilisateurs).where(eq(utilisateurs.id, id));

  return {
    ok: true,
    message: `Compte de ${cible.nom} supprimé. Le journal d’audit garde son nom et son rôle.`,
  };
}

function libelleRole(role: string): string {
  return ROLES.find((r) => r.cle === role)?.libelle ?? role;
}

/** Vrai quand, ce compte mis de côté, il ne reste aucun super-admin actif.
 *  Un back-office sans super-admin ne se répare pas depuis le back-office. */
async function dernierSuperAdmin(id: string): Promise<boolean> {
  const [ligne] = await db.execute<{ n: number }>(raw`
    select count(*)::int as n from utilisateurs
    where role = 'super_admin' and desactive_le is null and id <> ${id}`);
  return Number(ligne?.n ?? 0) === 0;
}

/* ------------------------------------------------------------------ */
/* Sécurité                                                            */
/* ------------------------------------------------------------------ */

export type EtatAudit = {
  lignes: number;
  racine: string | null;
  derniereLe: Date | null;
};

export async function etatChaineAudit(): Promise<EtatAudit> {
  const [compte] = await db.execute<{ n: number }>(raw`select count(*)::int as n from journal_audit`);
  const [derniere] = await db
    .select({ hash: journalAudit.hash, creeLe: journalAudit.creeLe })
    .from(journalAudit)
    .orderBy(raw`id desc`)
    .limit(1);

  return {
    lignes: Number(compte?.n ?? 0),
    racine: derniere?.hash ?? null,
    derniereLe: derniere?.creeLe ?? null,
  };
}

/** Rejoue la chaîne de hachage côté base, par la fonction SQL qui la calcule.
 *  C'est la même vérification que `pnpm verif-audit`, à un clic. */
export async function verifierChaineAudit(): Promise<Retour> {
  const [v] = await db.execute<{ lignes_verifiees: string; premiere_rupture: string | null }>(
    raw`select * from verifier_chaine_audit()`,
  );
  const lignes = Number(v?.lignes_verifiees ?? 0);

  if (v?.premiere_rupture != null) {
    return {
      ok: false,
      message:
        `Chaîne rompue à la ligne ${v.premiere_rupture} (${lignes} lignes saines avant elle). ` +
        'Le journal a été modifié hors de audit_append() : ne publiez aucun résultat avant ' +
        'd’avoir établi ce qui s’est passé.',
    };
  }
  return { ok: true, message: `Chaîne intacte : ${lignes} ligne(s) vérifiée(s).` };
}
