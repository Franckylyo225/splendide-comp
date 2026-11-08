import { and, asc, eq, inArray, sql as raw } from 'drizzle-orm';
import { db } from '@/db/client';
import {
  candidates,
  categories,
  criteresJury,
  editions,
  jures,
  notations,
  notes,
  participations,
  zones,
} from '@/db/schema';
import { horloge, mailer } from '@/lib/adapters';
import { env } from '@/lib/env';
import {
  VALIDITE_LIEN_MINUTES,
  genererJeton,
  hacherJeton,
  jetonCorrespond,
} from './session';

/** Service de l'espace jury.
 *
 *  Règle qui gouverne tout le module : un juré ne voit que les finalistes des
 *  catégories qui lui sont affectées, et que ses propres notes. Ni les votes du
 *  public, ni les notes des autres, ni le classement (brief §7.4). Chaque
 *  lecture filtre donc par `jureId`, sans exception. */

export type EtatNotation = 'a_noter' | 'brouillon' | 'validee' | 'verrouillee';

export type LigneListe = {
  participationId: string;
  numero: number;
  prenom: string;
  nom: string;
  categorie: string;
  zone: string | null;
  etat: EtatNotation;
};

/** Envoie un lien de connexion. Le message est le même que l'adresse existe ou
 *  non : on ne révèle jamais qui fait partie du jury. */
export async function demanderLien(email: string): Promise<void> {
  const [jure] = await db
    .select({ id: jures.id, nom: jures.nom })
    .from(jures)
    .where(eq(jures.email, email.trim().toLowerCase()))
    .limit(1);
  if (!jure) return;

  const jeton = genererJeton();
  const expire = new Date(horloge.maintenant().getTime() + VALIDITE_LIEN_MINUTES * 60_000);

  await db
    .update(jures)
    .set({ tokenInvitation: hacherJeton(jeton), tokenExpireLe: expire })
    .where(eq(jures.id, jure.id));

  const lien = `${env.APP_URL}/jury/acces?jeton=${jeton}`;
  await mailer.envoyer({
    destinataire: email,
    sujet: 'Votre lien de connexion — espace jury Splendide Compétition',
    html: `<p>Bonjour ${jure.nom},</p>
<p>Voici votre lien de connexion à l'espace jury. Il fonctionne une seule fois et expire dans ${VALIDITE_LIEN_MINUTES} minutes.</p>
<p><a href="${lien}">${lien}</a></p>
<p>Vos notes restent modifiables tant que vous ne les avez pas validées.</p>`,
  });
}

/** Consomme un lien d'invitation. Le jeton est effacé : il ne sert qu'une fois. */
export async function consommerJeton(jeton: string) {
  const maintenant = horloge.maintenant();
  const candidats = await db
    .select({
      id: jures.id,
      editionId: jures.editionId,
      token: jures.tokenInvitation,
      expire: jures.tokenExpireLe,
      cloture: jures.notationClotureeLe,
    })
    .from(jures)
    .where(eq(jures.tokenInvitation, hacherJeton(jeton)))
    .limit(1);

  const jure = candidats[0];
  if (!jure || !jetonCorrespond(jeton, jure.token)) return null;
  if (!jure.expire || jure.expire < maintenant) return null;

  await db
    .update(jures)
    .set({ tokenInvitation: null, tokenExpireLe: null, derniereConnexionLe: maintenant })
    .where(eq(jures.id, jure.id));

  return { jureId: jure.id, editionId: jure.editionId };
}

export async function jureParId(jureId: string) {
  const [j] = await db
    .select({
      id: jures.id,
      nom: jures.nom,
      editionId: jures.editionId,
      categoriesAffectees: jures.categoriesAffectees,
      notationClotureeLe: jures.notationClotureeLe,
      annee: editions.annee,
    })
    .from(jures)
    .innerJoin(editions, eq(editions.id, jures.editionId))
    .where(eq(jures.id, jureId))
    .limit(1);
  return j ?? null;
}

function etatDepuisNotes(
  lignes: { etat: string }[],
  nbCriteres: number,
): EtatNotation {
  if (lignes.length === 0) return 'a_noter';
  if (lignes.some((l) => l.etat === 'verrouillee')) return 'verrouillee';
  if (lignes.length >= nbCriteres && lignes.every((l) => l.etat === 'validee')) return 'validee';
  return 'brouillon';
}

/** Les finalistes à noter, pour ce juré seulement. */
export async function listeANoter(jureId: string): Promise<LigneListe[]> {
  const jure = await jureParId(jureId);
  if (!jure) return [];

  const affectees = jure.categoriesAffectees ?? [];
  const lignes = await db
    .select({
      participationId: participations.id,
      numero: participations.ordreAffichage,
      prenom: candidates.prenom,
      nom: candidates.nom,
      categorie: categories.nom,
      categorieId: categories.id,
      zone: zones.nom,
    })
    .from(participations)
    .innerJoin(candidates, eq(candidates.id, participations.candidateId))
    .innerJoin(categories, eq(categories.id, participations.categorieId))
    .leftJoin(zones, eq(zones.id, participations.zoneId))
    .where(
      and(
        eq(participations.editionId, jure.editionId),
        eq(participations.statut, 'finaliste'),
        affectees.length > 0 ? inArray(categories.id, affectees) : undefined,
      ),
    )
    .orderBy(asc(participations.ordreAffichage));

  const nbCriteres = await compterCriteres(jure.editionId);
  const sesNotes = await db
    .select({ participationId: notes.participationId, etat: notes.etat })
    .from(notes)
    .where(eq(notes.jureId, jureId));

  const parParticipation = new Map<string, { etat: string }[]>();
  for (const n of sesNotes) {
    parParticipation.set(n.participationId, [
      ...(parParticipation.get(n.participationId) ?? []),
      { etat: n.etat },
    ]);
  }

  return lignes.map((l) => ({
    participationId: l.participationId,
    numero: l.numero,
    prenom: l.prenom,
    nom: l.nom,
    categorie: l.categorie,
    zone: l.zone,
    etat: etatDepuisNotes(parParticipation.get(l.participationId) ?? [], nbCriteres),
  }));
}

async function compterCriteres(editionId: string) {
  const lignes = await db
    .select({ id: criteresJury.id })
    .from(criteresJury)
    .where(eq(criteresJury.editionId, editionId));
  return lignes.length;
}

/** Tout ce qu'il faut pour l'écran de notation d'une finaliste. */
export async function chargerNotation(jureId: string, participationId: string) {
  const jure = await jureParId(jureId);
  if (!jure) return null;

  const [fiche] = await db
    .select({
      participationId: participations.id,
      numero: participations.ordreAffichage,
      prenom: candidates.prenom,
      nom: candidates.nom,
      activite: candidates.activite,
      videoRef: participations.videoRef,
      categorie: categories.nom,
      categorieId: categories.id,
      zone: zones.nom,
    })
    .from(participations)
    .innerJoin(candidates, eq(candidates.id, participations.candidateId))
    .innerJoin(categories, eq(categories.id, participations.categorieId))
    .leftJoin(zones, eq(zones.id, participations.zoneId))
    .where(
      and(
        eq(participations.id, participationId),
        eq(participations.editionId, jure.editionId),
        eq(participations.statut, 'finaliste'),
      ),
    )
    .limit(1);

  // Cloisonnement : une finaliste hors des catégories affectées n'existe pas
  // pour ce juré, même en forgeant l'URL.
  const affectees = jure.categoriesAffectees ?? [];
  if (!fiche || (affectees.length > 0 && !affectees.includes(fiche.categorieId))) return null;

  const criteres = await db
    .select()
    .from(criteresJury)
    .where(eq(criteresJury.editionId, jure.editionId))
    .orderBy(asc(criteresJury.ordre));

  const sesNotes = await db
    .select()
    .from(notes)
    .where(and(eq(notes.jureId, jureId), eq(notes.participationId, participationId)));

  const [entete] = await db
    .select()
    .from(notations)
    .where(and(eq(notations.jureId, jureId), eq(notations.participationId, participationId)))
    .limit(1);

  const etat = etatDepuisNotes(sesNotes, criteres.length);

  return {
    jure: { nom: jure.nom, annee: jure.annee, clotureLe: jure.notationClotureeLe },
    fiche,
    criteres: criteres.map((c) => ({
      id: c.id,
      nom: c.nom,
      aide: c.aide,
      poids: c.poids,
      noteMax: c.noteMax,
      valeur: sesNotes.find((n) => n.critereId === c.id)?.valeur
        ? Number(sesNotes.find((n) => n.critereId === c.id)!.valeur)
        : null,
      commentaire: sesNotes.find((n) => n.critereId === c.id)?.commentaire ?? '',
    })),
    commentaireGlobal: entete?.commentaireGlobal ?? '',
    etat,
  };
}

/** Enregistre un brouillon, ou valide définitivement.
 *  La validation n'est possible que si tous les critères sont renseignés, et
 *  elle est irréversible : le déclencheur `notes_definitives` l'impose. */
export async function enregistrerNotation(entree: {
  jureId: string;
  participationId: string;
  valeurs: Record<string, number | null>;
  commentaires: Record<string, string>;
  commentaireGlobal: string;
  valider: boolean;
}): Promise<{ ok: true; etat: EtatNotation } | { ok: false; message: string }> {
  const chargement = await chargerNotation(entree.jureId, entree.participationId);
  if (!chargement) return { ok: false, message: 'Cette finaliste ne vous est pas affectée.' };
  if (chargement.etat !== 'a_noter' && chargement.etat !== 'brouillon') {
    return { ok: false, message: 'Vos notes sont déjà validées : elles ne peuvent plus changer.' };
  }
  if (chargement.jure.clotureLe) {
    return { ok: false, message: 'La notation est close pour cette édition.' };
  }

  // Les valeurs reçues complètent celles déjà enregistrées : la confirmation
  // sans JavaScript arrive sur un second formulaire, qui ne reposte pas la
  // grille. Sans cette fusion, valider effacerait le brouillon.
  const valeursFinales = new Map<string, number>();
  for (const critere of chargement.criteres) {
    const recue = entree.valeurs[critere.id];
    const retenue = typeof recue === 'number' ? recue : critere.valeur;
    if (typeof retenue === 'number') valeursFinales.set(critere.id, retenue);
  }

  if (entree.valider && valeursFinales.size < chargement.criteres.length) {
    return {
      ok: false,
      message: `Renseignez les ${chargement.criteres.length} critères pour valider.`,
    };
  }

  const maintenant = horloge.maintenant();
  const etat = entree.valider ? 'validee' : 'brouillon';

  for (const critere of chargement.criteres) {
    const valeur = valeursFinales.get(critere.id);
    if (typeof valeur !== 'number') continue;
    const bornee = Math.max(0, Math.min(critere.noteMax, valeur));

    await db
      .insert(notes)
      .values({
        jureId: entree.jureId,
        participationId: entree.participationId,
        critereId: critere.id,
        valeur: String(bornee),
        commentaire: entree.commentaires[critere.id] ?? critere.commentaire ?? null,
        etat,
        valideeLe: entree.valider ? maintenant : null,
      })
      .onConflictDoUpdate({
        target: [notes.jureId, notes.participationId, notes.critereId],
        set: {
          valeur: String(bornee),
          commentaire: entree.commentaires[critere.id] ?? critere.commentaire ?? null,
          etat,
          valideeLe: entree.valider ? maintenant : null,
          majLe: maintenant,
        },
      });
  }

  await db
    .insert(notations)
    .values({
      jureId: entree.jureId,
      participationId: entree.participationId,
      commentaireGlobal: entree.commentaireGlobal || chargement.commentaireGlobal || null,
    })
    .onConflictDoUpdate({
      target: [notations.jureId, notations.participationId],
      set: {
        commentaireGlobal: entree.commentaireGlobal || chargement.commentaireGlobal || null,
        majLe: maintenant,
      },
    });

  if (entree.valider) {
    await db.execute(
      raw`select audit_append('jure'::acteur_audit, ${entree.jureId}, 'notes.validees',
                              'participation', ${entree.participationId})`,
    );
  }

  return { ok: true, etat };
}

/** Avancement du juré, affiché en tête de liste. */
export function avancement(lignes: LigneListe[]) {
  return {
    total: lignes.length,
    validees: lignes.filter((l) => l.etat === 'validee' || l.etat === 'verrouillee').length,
    brouillons: lignes.filter((l) => l.etat === 'brouillon').length,
    aNoter: lignes.filter((l) => l.etat === 'a_noter').length,
  };
}
