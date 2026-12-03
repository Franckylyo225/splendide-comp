import { asc, eq, sql as raw } from 'drizzle-orm';
import { db } from '@/db/client';
import { prix } from '@/db/schema';
import { detailSql } from '@/lib/erreurs';
import { invaliderEdition } from './invalidation';

/** Les prix d'une compétition.
 *
 *  Trois modes d'attribution, et trois seulement. C'est le cœur de la
 *  simplification : avant, un prix pouvait se décider par le jury seul, par un
 *  score global toutes catégories, par des pondérations propres… et personne ne
 *  savait plus dire qui gagnait quoi. Désormais :
 *
 *   - **1re de la catégorie** : le classement final de sa catégorie décide.
 *   - **Plus de votes du public** : le nombre de voix, et rien d'autre.
 *   - **Choix manuel** : l'équipe désigne la lauréate.
 */

export type Retour = { ok: true; message: string } | { ok: false; message: string };

export const MODES = [
  {
    cle: 'score_global' as const,
    libelle: '1re de la catégorie',
    detail: 'Le classement final de la catégorie choisie décide.',
    demandeCategorie: true,
  },
  {
    cle: 'vote_public_seul' as const,
    libelle: 'Plus de votes du public',
    detail: 'Le nombre de voix, toutes catégories confondues.',
    demandeCategorie: false,
  },
  {
    cle: 'decision_organisateur' as const,
    libelle: 'Choix manuel',
    detail: 'L’équipe désigne la lauréate.',
    demandeCategorie: false,
  },
] as const;

export type ModePrix = (typeof MODES)[number]['cle'];

export type ChampsPrix = {
  nom: string;
  montantFcfa: string;
  mode: string;
  categorieId: string;
  laureateChoisieId: string;
  description: string;
};

function valider(c: ChampsPrix): { faute: string } | { montant: number | null; mode: ModePrix } {
  if (!c.nom.trim()) return { faute: 'Le nom du prix est obligatoire.' };

  const mode = MODES.find((m) => m.cle === c.mode);
  if (!mode) return { faute: 'Mode d’attribution inconnu.' };

  if (mode.demandeCategorie && !c.categorieId) {
    return { faute: 'Ce mode demande une catégorie : sans elle, le prix ne désigne personne.' };
  }

  const brut = c.montantFcfa.replace(/[\s.]/g, '').replace(',', '.');
  if (brut === '') return { montant: null, mode: mode.cle };

  const montant = Number(brut);
  if (!Number.isFinite(montant) || montant < 0) {
    return { faute: 'Le montant doit être un nombre de francs, ou rester vide.' };
  }
  return { montant: Math.round(montant), mode: mode.cle };
}

export async function listerPrix(editionId: string) {
  return db
    .select()
    .from(prix)
    .where(eq(prix.editionId, editionId))
    .orderBy(asc(prix.ordre), asc(prix.nom));
}

export async function ajouterPrix(
  editionId: string,
  acteur: string,
  c: ChampsPrix,
): Promise<Retour> {
  const v = valider(c);
  if ('faute' in v) return { ok: false, message: v.faute };

  const [{ suivant }] = await db.execute<{ suivant: number }>(raw`
    select coalesce(max(ordre), 0) + 1 as suivant from prix where edition_id = ${editionId}`);

  try {
    const [cree] = await db
      .insert(prix)
      .values({
        editionId,
        nom: c.nom.trim(),
        montantFcfa: v.montant,
        modeAttribution: v.mode,
        categorieId: v.mode === 'score_global' ? c.categorieId : null,
        laureateChoisieId:
          v.mode === 'decision_organisateur' && c.laureateChoisieId ? c.laureateChoisieId : null,
        description: c.description.trim() || null,
        ordre: Number(suivant),
      })
      .returning({ id: prix.id });

    await db.execute(
      raw`select audit_append('admin', ${acteur}, 'prix.ajoute', 'prix', ${cree.id},
                              ${JSON.stringify({ nom: c.nom.trim(), mode: v.mode })}::jsonb)`,
    );
  } catch (e) {
    if (detailSql(e).includes('prix_choix_manuel_seulement')) {
      return { ok: false, message: 'Une lauréate ne se désigne que pour le mode « Choix manuel ».' };
    }
    return { ok: false, message: 'Enregistrement impossible.' };
  }

  invaliderEdition();
  return { ok: true, message: `Prix « ${c.nom.trim()} » ajouté.` };
}

export async function modifierPrix(id: string, acteur: string, c: ChampsPrix): Promise<Retour> {
  const v = valider(c);
  if ('faute' in v) return { ok: false, message: v.faute };

  const [avant] = await db.select().from(prix).where(eq(prix.id, id)).limit(1);
  if (!avant) return { ok: false, message: 'Prix introuvable.' };

  // Changer de mode efface ce que l'ancien mode portait : une catégorie n'a
  // plus de sens pour un prix du public, ni un choix manuel pour un prix
  // calculé. Les laisser traîner ferait des réglages fantômes.
  await db
    .update(prix)
    .set({
      nom: c.nom.trim(),
      montantFcfa: v.montant,
      modeAttribution: v.mode,
      categorieId: v.mode === 'score_global' ? c.categorieId : null,
      laureateChoisieId:
        v.mode === 'decision_organisateur' && c.laureateChoisieId ? c.laureateChoisieId : null,
      description: c.description.trim() || null,
    })
    .where(eq(prix.id, id));

  await db.execute(
    raw`select audit_append('admin', ${acteur}, 'prix.modifie', 'prix', ${id},
                            ${JSON.stringify({ avant: avant.nom, apres: c.nom.trim() })}::jsonb)`,
  );

  invaliderEdition();
  return { ok: true, message: `Prix « ${c.nom.trim()} » à jour.` };
}

/** Supprimer un prix.
 *
 *  Refusé si des résultats s'y rattachent : `resultats.prix_id` est en
 *  cascade, donc la suppression effacerait un palmarès proclamé. On préfère
 *  le dire que de l'effacer en silence. */
export async function supprimerPrix(id: string, acteur: string): Promise<Retour> {
  const [ligne] = await db.select().from(prix).where(eq(prix.id, id)).limit(1);
  if (!ligne) return { ok: false, message: 'Prix introuvable.' };

  const [{ n }] = await db.execute<{ n: number }>(raw`
    select count(*)::int as n from resultats where prix_id = ${id}`);
  if (Number(n) > 0) {
    return {
      ok: false,
      message: `« ${ligne.nom} » a déjà été proclamé : il ne se supprime plus.`,
    };
  }

  await db.execute(
    raw`select audit_append('admin', ${acteur}, 'prix.supprime', 'prix', ${id},
                            ${JSON.stringify({ nom: ligne.nom })}::jsonb)`,
  );
  await db.delete(prix).where(eq(prix.id, id));

  invaliderEdition();
  return { ok: true, message: `Prix « ${ligne.nom} » supprimé.` };
}
