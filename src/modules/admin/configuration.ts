import { eq, sql as raw } from 'drizzle-orm';
import { db } from '@/db/client';
import { editions } from '@/db/schema';
import { detailSql } from '@/lib/erreurs';
import type { Competition } from '@/modules/admin/competitions';

/** Les réglages d'une compétition, après sa création.
 *
 *  Jusqu'ici une édition était figée dès l'assistant : ni son nom, ni ses
 *  dates, ni son plafond par IP ne se reprenaient. On ne pouvait qu'ouvrir ou
 *  fermer les votes « maintenant » — pratique le soir de la finale, inutile
 *  pour décaler une ouverture d'une semaine.
 *
 *  Deux choses ne se modifient pas ici, et c'est voulu :
 *  — **l'année**, qui est l'adresse de la compétition (`/edition/2026`, et
 *    `/admin/competition/2026`). La changer casserait des liens déjà partagés
 *    et le palmarès ;
 *  — **les parts public et jury**, qui restent dans l'onglet Résultats, là où
 *    l'on voit le classement se déplacer quand on les change.
 */

export type EntreeConfiguration = {
  libelle: string;
  ouverture: Date | null;
  fermeture: Date | null;
  plafondVotesParIpJour: number;
  description: string | null;
  lieuCeremonie: string | null;
};

export type Resultat = { ok: true } | { ok: false; message: string };

/** La fenêtre de vote, vérifiée avant la base.
 *
 *  La contrainte `editions_fenetre_ordonnee` dit déjà non, mais elle le dit en
 *  anglais et en SQL. Cette fonction est la même règle, en français, et c'est
 *  elle que l'assistant de création partage : deux endroits qui valideraient
 *  séparément finiraient par diverger. */
export function validerFenetre(ouverture: Date | null, fermeture: Date | null): string | null {
  if (fermeture && !ouverture) {
    return 'Une fermeture sans ouverture : renseignez les deux dates, ou aucune.';
  }
  if (ouverture && fermeture && ouverture >= fermeture) {
    return 'La fermeture des votes doit être postérieure à l’ouverture.';
  }
  return null;
}

export function validerConfiguration(entree: EntreeConfiguration): string | null {
  if (!entree.libelle.trim()) return 'Le nom de la compétition est obligatoire.';
  if (entree.libelle.trim().length > 120) return 'Le nom ne peut pas dépasser 120 caractères.';

  const plafond = entree.plafondVotesParIpJour;
  if (!Number.isInteger(plafond) || plafond < 1 || plafond > 10_000) {
    return 'Le plafond par adresse IP doit être un nombre entier entre 1 et 10 000.';
  }

  return validerFenetre(entree.ouverture, entree.fermeture);
}

export async function modifierConfiguration(
  competition: Competition,
  entree: EntreeConfiguration,
  utilisateurId: string,
): Promise<Resultat> {
  // Une édition proclamée ne bouge plus : c'est la proclamation qui tient lieu
  // d'archivage, et le palmarès publié doit rester ce qu'il était.
  if (competition.resultatsPubliesLe) {
    return { ok: false, message: 'Les résultats sont proclamés : cette compétition ne se modifie plus.' };
  }

  const faute = validerConfiguration(entree);
  if (faute) return { ok: false, message: faute };

  try {
    await db
      .update(editions)
      .set({
        libelle: entree.libelle.trim(),
        ouvertureVotes: entree.ouverture,
        fermetureVotes: entree.fermeture,
        plafondVotesParIpJour: entree.plafondVotesParIpJour,
        description: entree.description?.trim() || null,
        lieuCeremonie: entree.lieuCeremonie?.trim() || null,
      })
      .where(eq(editions.id, competition.id));
  } catch (erreur) {
    return { ok: false, message: `Enregistrement refusé par la base : ${detailSql(erreur)}` };
  }

  await db.execute(
    raw`select audit_append('admin', ${utilisateurId}, 'edition.configuration',
                            'edition', ${competition.id})`,
  );
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Suppression                                                         */
/* ------------------------------------------------------------------ */

export type ObstacleSuppression = { raison: string };

/** Ce que la suppression emporterait, et ce qui l'empêche.
 *
 *  Compté avant d'afficher le bouton : annoncer « 12 finalistes seront
 *  effacées » vaut mieux qu'un écran qui efface en silence. */
export async function etatSuppression(competition: Competition) {
  const [l] = await db.execute<{
    finalistes: number;
    categories: number;
    prix: number;
    votes: number;
  }>(raw`
    select (select count(*) from participations where edition_id = ${competition.id})::int as finalistes,
           (select count(*) from categories    where edition_id = ${competition.id})::int as categories,
           (select count(*) from prix          where edition_id = ${competition.id})::int as prix,
           (select count(*) from votes         where edition_id = ${competition.id})::int as votes`);

  const compte = {
    finalistes: Number(l?.finalistes ?? 0),
    categories: Number(l?.categories ?? 0),
    prix: Number(l?.prix ?? 0),
    votes: Number(l?.votes ?? 0),
  };

  return { ...compte, obstacle: obstacleSuppression(competition, compte.votes) };
}

/** La règle, isolée pour être testable sans base. */
export function obstacleSuppression(
  competition: Pick<Competition, 'estPubliee' | 'resultatsPubliesLe'>,
  nbVotes: number,
): string | null {
  if (competition.resultatsPubliesLe) {
    return 'Les résultats sont proclamés : cette compétition fait partie du palmarès et ne s’efface pas.';
  }
  if (competition.estPubliee) {
    return 'Cette compétition est en ligne. Retirez-la du site d’abord : on n’efface pas une page que des gens ont pu partager.';
  }
  // La base le refuserait de toute façon — `votes.edition_id` est en RESTRICT.
  // Autant le dire ici, en français, plutôt que de laisser remonter une
  // violation de clé étrangère.
  if (nbVotes > 0) {
    return `Cette compétition porte ${nbVotes.toLocaleString('fr-FR')} voix. Les votes ne s’effacent jamais : ils s’invalident, avec un motif.`;
  }
  return null;
}

export async function supprimerCompetition(
  competition: Competition,
  utilisateurId: string,
): Promise<Resultat> {
  const etat = await etatSuppression(competition);
  if (etat.obstacle) return { ok: false, message: etat.obstacle };

  // Le journal garde la trace avant l'effacement : après, il n'y aurait plus
  // rien à nommer. La cible du journal est un identifiant libre, pas une clé
  // étrangère — la ligne survit donc à l'édition.
  await db.execute(
    raw`select audit_append('admin', ${utilisateurId}, 'edition.supprimee',
                            'edition', ${competition.id},
                            ${JSON.stringify({
                              annee: competition.annee,
                              libelle: competition.libelle,
                              finalistes: etat.finalistes,
                              categories: etat.categories,
                              prix: etat.prix,
                            })}::jsonb)`,
  );

  try {
    await db.delete(editions).where(eq(editions.id, competition.id));
  } catch (erreur) {
    return { ok: false, message: `Suppression refusée par la base : ${detailSql(erreur)}` };
  }

  return { ok: true };
}
