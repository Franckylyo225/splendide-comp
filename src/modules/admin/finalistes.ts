import { eq, sql as raw } from 'drizzle-orm';
import { db } from '@/db/client';
import { candidates, participations } from '@/db/schema';
import { stockage } from '@/lib/adapters';
import { detailSql } from '@/lib/erreurs';
import { verifierImage } from '@/lib/securite/image';
import { invaliderCandidate, invaliderEdition } from './invalidation';

/** Ajouter, modifier et retirer une finaliste.
 *
 *  Les candidates sont saisies par l'équipe : il n'y a pas d'inscription
 *  publique. Trois gestes, et rien d'autre — le brief tient en une phrase :
 *  photo, nom, catégorie, lien vidéo, présentation courte.
 */

export type Retour = { ok: true; message: string } | { ok: false; message: string };

export const PHOTO_MAX_OCTETS = 4 * 1024 * 1024;
const PRESENTATION_MAX = 300;

function slugifier(prenom: string, nom: string): string {
  return `${prenom}-${nom}`
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9-]/gi, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
}

/** Les trois plateformes que le brief autorise, et elles seules : un lien
 *  ailleurs serait affiché tel quel sur la fiche publique. */
function videoAcceptee(url: string): boolean {
  try {
    const hote = new URL(url).hostname.replace(/^www\./, '');
    return [
      'youtube.com',
      'youtu.be',
      'm.youtube.com',
      'facebook.com',
      'fb.watch',
      'tiktok.com',
      'vm.tiktok.com',
    ].includes(hote);
  } catch {
    return false;
  }
}

type Champs = {
  prenom: string;
  nom: string;
  categorieId: string;
  videoRef: string;
  presentation: string;
  photo: unknown;
};

function valider(c: Champs): string | null {
  if (!c.prenom.trim()) return 'Le prénom est obligatoire.';
  if (!c.nom.trim()) return 'Le nom est obligatoire.';
  if (!c.categorieId) return 'La catégorie est obligatoire.';
  if (c.presentation.length > PRESENTATION_MAX) {
    return `La présentation fait ${c.presentation.length} caractères, le maximum est ${PRESENTATION_MAX}.`;
  }
  if (c.videoRef.trim() && !videoAcceptee(c.videoRef.trim())) {
    return 'Le lien vidéo doit être une adresse YouTube, Facebook ou TikTok.';
  }
  return null;
}

/** Dépose la photo et renvoie son URL, ou null si aucune n'est fournie. */
async function deposerPhoto(
  fichier: unknown,
  slug: string,
): Promise<{ ok: true; url: string | null } | { ok: false; message: string }> {
  const estVide =
    !fichier ||
    typeof fichier !== 'object' ||
    !('size' in fichier) ||
    (fichier as { size: number }).size === 0;
  if (estVide) return { ok: true, url: null };

  const verdict = await verifierImage(fichier, PHOTO_MAX_OCTETS);
  if (!verdict.ok) return verdict;

  // L'horodatage dans le nom : une URL ne change jamais de contenu, donc elle
  // se met en cache sans limite.
  const depot = await stockage.enregistrer(
    `finalistes/${slug}-${Date.now()}.${verdict.format.extension}`,
    verdict.octets,
    { visibilite: 'public', typeMime: verdict.format.type },
  );
  return { ok: true, url: depot.url ?? null };
}

export async function ajouterFinaliste(
  editionId: string,
  acteur: string,
  c: Champs,
): Promise<Retour> {
  const faute = valider(c);
  if (faute) return { ok: false, message: faute };

  const prenom = c.prenom.trim();
  const nom = c.nom.trim();
  const slug = slugifier(prenom, nom);

  const photo = await deposerPhoto(c.photo, slug);
  if (!photo.ok) return photo;

  try {
    const [candidate] = await db
      .insert(candidates)
      .values({ prenom, nom, slug, photoUrl: photo.url })
      .returning({ id: candidates.id });

    // Le numéro d'affichage suit l'ordre d'arrivée : la première ajoutée est
    // la numéro 1, et l'équipe réordonne ensuite si elle veut.
    const [{ suivant }] = await db.execute<{ suivant: number }>(raw`
      select coalesce(max(ordre_affichage), 0) + 1 as suivant
      from participations where edition_id = ${editionId}`);

    const [part] = await db
      .insert(participations)
      .values({
        editionId,
        candidateId: candidate.id,
        categorieId: c.categorieId,
        presentation: c.presentation.trim() || null,
        videoRef: c.videoRef.trim() || null,
        photoUrl: photo.url,
        ordreAffichage: Number(suivant),
        publieeLe: new Date(),
      })
      .returning({ id: participations.id });

    await db.execute(
      raw`select audit_append('admin', ${acteur}, 'finaliste.ajoutee', 'participation',
                              ${part.id}, ${JSON.stringify({ prenom, nom, slug })}::jsonb)`,
    );
  } catch (e) {
    const detail = detailSql(e);
    if (detail.includes('candidates_slug')) {
      return { ok: false, message: `Une candidate nommée ${prenom} ${nom} existe déjà.` };
    }
    if (detail.includes('participations_edition_candidate')) {
      return { ok: false, message: 'Cette candidate participe déjà à cette édition.' };
    }
    return { ok: false, message: 'Enregistrement impossible.' };
  }

  invaliderEdition();
  return { ok: true, message: 'ajout' };
}

export async function modifierFinaliste(
  participationId: string,
  acteur: string,
  c: Champs,
): Promise<Retour> {
  const faute = valider(c);
  if (faute) return { ok: false, message: faute };

  const [avant] = await db
    .select({
      candidateId: participations.candidateId,
      slug: candidates.slug,
    })
    .from(participations)
    .innerJoin(candidates, eq(candidates.id, participations.candidateId))
    .where(eq(participations.id, participationId))
    .limit(1);
  if (!avant) return { ok: false, message: 'Finaliste introuvable.' };

  const photo = await deposerPhoto(c.photo, avant.slug);
  if (!photo.ok) return photo;

  // Le slug n'est **jamais** modifié : il sert l'URL `/vote/prenom-nom`, qui
  // circule sur WhatsApp. La changer casserait tous les liens déjà partagés.
  await db
    .update(candidates)
    .set({
      prenom: c.prenom.trim(),
      nom: c.nom.trim(),
      ...(photo.url ? { photoUrl: photo.url } : {}),
    })
    .where(eq(candidates.id, avant.candidateId));

  await db
    .update(participations)
    .set({
      categorieId: c.categorieId,
      presentation: c.presentation.trim() || null,
      videoRef: c.videoRef.trim() || null,
      ...(photo.url ? { photoUrl: photo.url } : {}),
    })
    .where(eq(participations.id, participationId));

  await db.execute(
    raw`select audit_append('admin', ${acteur}, 'finaliste.modifiee', 'participation',
                            ${participationId})`,
  );

  invaliderCandidate(avant.slug);
  invaliderEdition();
  return { ok: true, message: 'maj' };
}

/** Retirer, ce n'est pas effacer.
 *
 *  La participation est dépubliée, donc la fiche quitte le site — mais les
 *  voix déjà reçues restent en base, comptées dans l'historique. Supprimer la
 *  ligne serait refusé par la base de toute façon : `votes.participation_id`
 *  est en `restrict`, et c'est voulu. */
export async function retirerFinaliste(participationId: string, acteur: string): Promise<Retour> {
  const [ligne] = await db
    .select({ slug: candidates.slug })
    .from(participations)
    .innerJoin(candidates, eq(candidates.id, participations.candidateId))
    .where(eq(participations.id, participationId))
    .limit(1);
  if (!ligne) return { ok: false, message: 'Finaliste introuvable.' };

  await db
    .update(participations)
    .set({ publieeLe: null })
    .where(eq(participations.id, participationId));

  await db.execute(
    raw`select audit_append('admin', ${acteur}, 'finaliste.retiree', 'participation',
                            ${participationId})`,
  );

  invaliderCandidate(ligne.slug);
  invaliderEdition();
  return { ok: true, message: 'retrait' };
}
