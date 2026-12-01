import { asc, eq, sql as raw } from 'drizzle-orm';
import { stockage } from '@/lib/adapters';
import { db } from '@/db/client';
import { partenaires } from '@/db/schema';
import { verifierImage } from '@/lib/securite/image';

/** Partenaires : une seule liste, affichée partout sur le site.
 *
 *  **Une seule liste**, partagée par tout le site : il n'y a pas de
 *  rattachement à une édition. L'ordre d'affichage et le rôle (« Parrain »,
 *  « Mentor ») vivent sur le partenaire lui-même, et toute modification est
 *  visible partout dès l'invalidation du cache. Supprimer un partenaire le
 *  retire donc du site entier, archives comprises.
 *
 *  Les logos passent par le port de stockage, comme les photos de profil, et
 *  sont reconnus à leurs premiers octets. Un logo déposé dans `public/` par un
 *  développeur n'a pas de référence de stockage : il reste modifiable à la
 *  main, et le back-office ne prétend pas pouvoir l'effacer.
 */

/** Trois mégaoctets : un logo est souvent fourni en PNG exporté large, et
 *  l'affichage le borne de toute façon à 240 px. */
export const LOGO_MAX_OCTETS = 3 * 1024 * 1024;

export const TYPES_PARTENAIRE: { cle: TypePartenaire; libelle: string; detail: string }[] = [
  {
    cle: 'institutionnel',
    libelle: 'Institutionnel',
    detail: 'Ministère, mairie, agence publique. Seul type affiché dans le pied de page.',
  },
  { cle: 'sponsor_leader', libelle: 'Sponsor principal', detail: 'Porte l’édition.' },
  { cle: 'sponsor_epreuve', libelle: 'Sponsor d’épreuve', detail: 'Soutient une étape.' },
  { cle: 'technique', libelle: 'Technique', detail: 'Fournit un service, pas un financement.' },
  { cle: 'media', libelle: 'Média', detail: 'Couvre et diffuse.' },
  { cle: 'personnalite', libelle: 'Personnalité', detail: 'Parrain, marraine, mentor.' },
];

export type TypePartenaire =
  | 'institutionnel'
  | 'sponsor_leader'
  | 'sponsor_epreuve'
  | 'technique'
  | 'media'
  | 'personnalite';

export type Partenaire = {
  id: string;
  nom: string;
  type: TypePartenaire;
  logoUrl: string | null;
  /** Vrai quand le logo a été téléversé ici, donc effaçable ici. */
  logoTeleverse: boolean;
  siteUrl: string | null;
  description: string | null;
  roleAffiche: string | null;
  ordre: number;
};

export type Retour = { ok: true; message: string } | { ok: false; message: string };

function texte(valeur: string | null | undefined): string | null {
  const propre = (valeur ?? '').trim();
  return propre === '' ? null : propre;
}

/** Une adresse de site n'est acceptée qu'en http(s) : `javascript:` dans un
 *  lien du pied de page serait une porte ouverte. */
function lienValide(url: string | null): boolean {
  if (!url) return true;
  try {
    return ['http:', 'https:'].includes(new URL(url).protocol);
  } catch {
    return false;
  }
}

async function tracer(
  acteurId: string,
  action: string,
  cibleId: string,
  details?: Record<string, unknown>,
) {
  await db.execute(
    raw`select audit_append('admin'::acteur_audit, ${acteurId}, ${action}, 'partenaire',
                            ${cibleId}, ${details ? JSON.stringify(details) : null}::jsonb)`,
  );
}

/* ------------------------------------------------------------------ */
/* Le catalogue                                                        */
/* ------------------------------------------------------------------ */

export async function listerPartenaires(): Promise<Partenaire[]> {
  const lignes = await db
    .select()
    .from(partenaires)
    .orderBy(asc(partenaires.ordre), asc(partenaires.nom));

  return lignes.map((p) => ({
    id: p.id,
    nom: p.nom,
    type: p.type as TypePartenaire,
    logoUrl: p.logoUrl,
    logoTeleverse: Boolean(p.logoReference),
    siteUrl: p.siteUrl,
    description: p.description,
    roleAffiche: p.roleAffiche,
    ordre: p.ordre,
  }));
}

export async function partenaireParId(id: string): Promise<Partenaire | null> {
  const liste = await listerPartenaires();
  return liste.find((p) => p.id === id) ?? null;
}

export async function creerPartenaire(
  entree: { nom: string; type: string; siteUrl: string; description: string; roleAffiche: string },
  parId: string,
): Promise<Retour> {
  const nom = texte(entree.nom);
  const siteUrl = texte(entree.siteUrl);

  if (!nom || nom.length < 2) return { ok: false, message: 'Le nom est trop court.' };
  if (!TYPES_PARTENAIRE.some((t) => t.cle === entree.type)) {
    return { ok: false, message: 'Type de partenaire inconnu.' };
  }
  if (!lienValide(siteUrl)) {
    return { ok: false, message: 'L’adresse du site doit commencer par http:// ou https://.' };
  }

  const [existant] = await db
    .select({ id: partenaires.id })
    .from(partenaires)
    .where(eq(partenaires.nom, nom))
    .limit(1);
  if (existant) return { ok: false, message: `« ${nom} » figure déjà dans la liste.` };

  // En bout de liste : l'ordre se règle ensuite, ligne par ligne.
  const [dernier] = await db.execute<{ ordre: number }>(
    raw`select coalesce(max(ordre), 0)::int as ordre from partenaires`,
  );

  const [cree] = await db
    .insert(partenaires)
    .values({
      nom,
      type: entree.type as TypePartenaire,
      siteUrl,
      description: texte(entree.description),
      roleAffiche: texte(entree.roleAffiche),
      ordre: Number(dernier?.ordre ?? 0) + 1,
    })
    .returning({ id: partenaires.id });

  await tracer(parId, 'partenaire.cree', cree.id, { nom, type: entree.type });
  return { ok: true, message: `« ${nom} » ajouté à la liste. Pensez à son logo.` };
}

export async function modifierPartenaire(
  id: string,
  entree: {
    nom: string;
    type: string;
    siteUrl: string;
    description: string;
    roleAffiche: string;
    ordre: number;
  },
  parId: string,
): Promise<Retour> {
  const avant = await partenaireParId(id);
  if (!avant) return { ok: false, message: 'Partenaire introuvable.' };

  const nom = texte(entree.nom);
  const siteUrl = texte(entree.siteUrl);
  if (!nom || nom.length < 2) return { ok: false, message: 'Le nom est trop court.' };
  if (!TYPES_PARTENAIRE.some((t) => t.cle === entree.type)) {
    return { ok: false, message: 'Type de partenaire inconnu.' };
  }
  if (!lienValide(siteUrl)) {
    return { ok: false, message: 'L’adresse du site doit commencer par http:// ou https://.' };
  }
  if (!Number.isInteger(entree.ordre) || entree.ordre < 0 || entree.ordre > 999) {
    return { ok: false, message: 'L’ordre d’affichage doit être un nombre entre 0 et 999.' };
  }

  const [homonyme] = await db
    .select({ id: partenaires.id })
    .from(partenaires)
    .where(eq(partenaires.nom, nom))
    .limit(1);
  if (homonyme && homonyme.id !== id) {
    return { ok: false, message: `« ${nom} » figure déjà dans la liste.` };
  }

  await db
    .update(partenaires)
    .set({
      nom,
      type: entree.type as TypePartenaire,
      siteUrl,
      description: texte(entree.description),
      roleAffiche: texte(entree.roleAffiche),
      ordre: entree.ordre,
    })
    .where(eq(partenaires.id, id));

  await tracer(parId, 'partenaire.modifie', id, {
    nom_avant: avant.nom !== nom ? avant.nom : undefined,
    type_avant: avant.type !== entree.type ? avant.type : undefined,
  });
  return { ok: true, message: `« ${nom} » est à jour.` };
}

export async function changerLogo(id: string, fichier: unknown, parId: string): Promise<Retour> {
  const verdict = await verifierImage(fichier, LOGO_MAX_OCTETS);
  if (!verdict.ok) return verdict;

  const [avant] = await db
    .select({ nom: partenaires.nom, reference: partenaires.logoReference })
    .from(partenaires)
    .where(eq(partenaires.id, id))
    .limit(1);
  if (!avant) return { ok: false, message: 'Partenaire introuvable.' };

  const depot = await stockage.enregistrer(
    `partenaires/${id}-${Date.now()}.${verdict.format.extension}`,
    verdict.octets,
    { visibilite: 'public', typeMime: verdict.format.type },
  );

  await db
    .update(partenaires)
    .set({ logoUrl: depot.url ?? null, logoReference: depot.reference })
    .where(eq(partenaires.id, id));

  if (avant.reference) await stockage.supprimer(avant.reference).catch(() => {});

  await tracer(parId, 'partenaire.logo_change', id, {
    nom: avant.nom,
    type: verdict.format.type,
    octets: verdict.octets.length,
  });
  return { ok: true, message: `Logo de « ${avant.nom} » à jour.` };
}

export async function retirerLogo(id: string, parId: string): Promise<Retour> {
  const [avant] = await db
    .select({
      nom: partenaires.nom,
      url: partenaires.logoUrl,
      reference: partenaires.logoReference,
    })
    .from(partenaires)
    .where(eq(partenaires.id, id))
    .limit(1);
  if (!avant) return { ok: false, message: 'Partenaire introuvable.' };
  if (!avant.url) return { ok: true, message: 'Aucun logo à retirer.' };

  await db
    .update(partenaires)
    .set({ logoUrl: null, logoReference: null })
    .where(eq(partenaires.id, id));
  if (avant.reference) await stockage.supprimer(avant.reference).catch(() => {});

  await tracer(parId, 'partenaire.logo_retire', id, { nom: avant.nom });
  return {
    ok: true,
    message: avant.reference
      ? `Logo de « ${avant.nom} » retiré.`
      : `Logo de « ${avant.nom} » retiré de la fiche. Le fichier, lui, vit dans public/ : il faut un développeur pour l’effacer.`,
  };
}

/** Suppression. Elle retire le partenaire du site entier, archives comprises :
 *  le mot SUPPRIMER est exigé. */
export async function supprimerPartenaire(
  id: string,
  confirmation: string,
  parId: string,
): Promise<Retour> {
  const cible = await partenaireParId(id);
  if (!cible) return { ok: false, message: 'Partenaire introuvable.' };
  if (confirmation.trim().toUpperCase() !== 'SUPPRIMER') {
    return {
      ok: false,
      message: 'Partenaire conservé : le mot SUPPRIMER n’a pas été saisi correctement.',
    };
  }

  const [ligne] = await db
    .select({ reference: partenaires.logoReference })
    .from(partenaires)
    .where(eq(partenaires.id, id))
    .limit(1);

  await tracer(parId, 'partenaire.supprime', id, { nom: cible.nom, type: cible.type });

  await db.delete(partenaires).where(eq(partenaires.id, id));
  if (ligne?.reference) await stockage.supprimer(ligne.reference).catch(() => {});

  return { ok: true, message: `« ${cible.nom} » supprimé.` };
}
