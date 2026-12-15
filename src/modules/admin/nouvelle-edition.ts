import { and, asc, desc, eq, ne, sql as raw } from 'drizzle-orm';
import { db } from '@/db/client';
import { categories, contenus, editions, prix } from '@/db/schema';
import {
  CATEGORIES_PAR_DEFAUT,
  FAQ_VOTE_PAR_DEFAUT,
  textesPhaseParDefaut,
} from '@/modules/edition/modele';

/** Création d'une compétition par l'équipe, depuis le back-office.
 *
 *  Le site n'invente jamais une édition : tant que personne ne l'a créée et
 *  mise en ligne, il reste « sans compétition » et montre les archives.
 *
 *  L'édition entière naît en **une seule transaction** — catégories, prix,
 *  textes du bandeau — pour qu'il n'existe jamais d'édition à moitié créée.
 *  Elle naît **brouillon** : invisible du public jusqu'à la mise en ligne.
 *
 *  Par défaut, ce qui peut être repris de l'édition précédente l'est : une
 *  édition se ressemble d'une année à l'autre, et retaper les prix à la main
 *  est le meilleur moyen d'en oublier un. Ce qui est propre à une année — les
 *  dates, les finalistes, les notes, les votes — n'est jamais copié.
 */

export type EntreeNouvelleEdition = {
  annee: number;
  libelle: string;
  description: string | null;
  lieuCeremonie: string | null;
  /** Format `AAAA-MM-JJ`, ou nul tant que la date n'est pas arrêtée. */
  dateCeremonie: string | null;
  ouverture: Date | null;
  fermeture: Date | null;
  /** En pourcentage entier : la somme doit faire exactement 100. */
  parts: { public: number; jury: number };
  /** Reprendre les catégories et les prix de l'édition précédente. */
  reprendre: boolean;
};

export type ResultatCreation =
  | { ok: true; editionId: string; annee: number; repris: string[] }
  | { ok: false; message: string };

/** Un texte repris de l'édition précédente parle de son année : « Finale 2026 »
 *  n'a rien à faire sur le site de 2027. On remplace donc l'année dans les
 *  textes copiés. C'est volontairement grossier — un « 2026 » qui désignait
 *  vraiment l'édition passée sera réécrit aussi — mais ces textes sont faits
 *  pour être relus en back-office, et une année fausse dans le bandeau
 *  d'accueil se voit tout de suite. */
export function remplacerAnnee<T>(valeur: T, ancienne: number | undefined, nouvelle: number): T {
  if (!ancienne || ancienne === nouvelle || valeur == null) return valeur;
  return JSON.parse(JSON.stringify(valeur).replaceAll(String(ancienne), String(nouvelle))) as T;
}

/** L'édition la plus récente **qui a quelque chose à transmettre**, hors celle
 *  qu'on crée : c'est d'elle que la nouvelle hérite sa configuration.
 *
 *  La condition sur les catégories n'est pas un détail. Un brouillon créé puis
 *  laissé de côté est l'édition la plus récente sans rien contenir : s'il
 *  servait de source, l'option « Reprendre les catégories et prix de l'édition
 *  précédente » — cochée par défaut — ne ferait **rien**, sans le dire. L'équipe
 *  arriverait à l'étape 2 devant une liste de catégories vide, sans comprendre
 *  pourquoi, et retaperait tout. */
export async function editionPrecedente(annee?: number) {
  const aDesCategories = raw`exists (
    select 1 from ${categories} c where c.edition_id = ${editions.id})`;

  const [ligne] = await db
    .select()
    .from(editions)
    .where(
      annee === undefined
        ? aDesCategories
        : and(ne(editions.annee, annee), aDesCategories),
    )
    .orderBy(desc(editions.annee))
    .limit(1);
  return ligne ?? null;
}

/** L'année proposée par défaut : celle qui suit la dernière édition
 *  enregistrée, sans jamais descendre sous l'année en cours. */
export async function anneeProposee(maintenant: Date = new Date()): Promise<number> {
  const [derniere] = await db
    .select({ annee: editions.annee })
    .from(editions)
    .orderBy(desc(editions.annee))
    .limit(1);
  return Math.max(
    maintenant.getUTCFullYear(),
    (derniere?.annee ?? maintenant.getUTCFullYear() - 1) + 1,
  );
}

export function validerEntree(entree: EntreeNouvelleEdition): string | null {
  const { annee, parts } = entree;

  if (!Number.isInteger(annee) || annee < 2024 || annee > 2100) {
    return 'L’année doit être un nombre entre 2024 et 2100.';
  }
  if (parts.public + parts.jury !== 100) {
    return `Les deux parts font ${parts.public + parts.jury} % ensemble : il en faut 100.`;
  }
  if (parts.public < 0 || parts.jury < 0) return 'Une part ne peut pas être négative.';
  if (entree.ouverture && entree.fermeture && entree.ouverture >= entree.fermeture) {
    return 'La fermeture des votes doit être postérieure à l’ouverture.';
  }
  if (entree.fermeture && !entree.ouverture) {
    return 'Une fermeture sans ouverture : renseignez les deux dates, ou aucune.';
  }
  return null;
}

export async function creerEdition(
  entree: EntreeNouvelleEdition,
  utilisateurId: string,
): Promise<ResultatCreation> {
  const faute = validerEntree(entree);
  if (faute) return { ok: false, message: faute };

  const { annee, parts } = entree;

  const [existante] = await db
    .select({ id: editions.id })
    .from(editions)
    .where(eq(editions.annee, annee))
    .limit(1);
  if (existante) {
    return {
      ok: false,
      message: `L’édition ${annee} existe déjà. Choisissez une autre année, ou complétez celle qui existe.`,
    };
  }

  const precedente = await editionPrecedente(annee);
  const sourceId = entree.reprendre ? precedente?.id : undefined;
  const repris: string[] = [];

  const editionId = await db.transaction(async (tx) => {
    const [creee] = await tx
      .insert(editions)
      .values({
        annee,
        libelle: entree.libelle.trim() || `Édition ${annee}`,
        slug: String(annee),
        description: entree.description?.trim() || null,
        lieuCeremonie: entree.lieuCeremonie?.trim() || null,
        dateCeremonie: entree.dateCeremonie || null,
        ouvertureVotes: entree.ouverture,
        fermetureVotes: entree.fermeture,
        partPublic: (parts.public / 100).toFixed(3),
        partJury: (parts.jury / 100).toFixed(3),
        estPubliee: false,
      })
      .returning({ id: editions.id });

    /* --- Catégories. Les codes servent à retrouver les prix par catégorie. --- */
    const anciennes = sourceId
      ? await tx
          .select()
          .from(categories)
          .where(eq(categories.editionId, sourceId))
          .orderBy(asc(categories.ordre))
      : [];

    const aCreer =
      anciennes.length > 0
        ? anciennes.map((c, i) => ({
            code: c.code,
            nom: c.nom,
            descriptionSimple: c.descriptionSimple,
            niveauEtudesMin: c.niveauEtudesMin,
            ordre: c.ordre ?? i + 1,
          }))
        : CATEGORIES_PAR_DEFAUT.map((c, i) => ({ ...c, ordre: i + 1 }));
    if (anciennes.length > 0) repris.push(`${anciennes.length} catégories`);

    const parCode = new Map<string, string>();
    for (const c of aCreer) {
      const [ligne] = await tx
        .insert(categories)
        .values({ ...c, editionId: creee.id })
        .returning({ id: categories.id });
      parCode.set(c.code, ligne.id);
    }

    /* --- Prix. Les montants sont repris tels quels : ils changent d'une année
           à l'autre, et c'est à l'équipe de les confirmer. La lauréate d'un
           choix manuel, elle, n'est **jamais** copiée — elle appartient à
           l'édition passée. --- */
    if (sourceId) {
      const anciensPrix = await tx
        .select()
        .from(prix)
        .where(eq(prix.editionId, sourceId))
        .orderBy(asc(prix.ordre));

      for (const p of anciensPrix) {
        const ancienneCategorie = p.categorieId
          ? anciennes.find((c) => c.id === p.categorieId)
          : undefined;
        await tx.insert(prix).values({
          editionId: creee.id,
          nom: remplacerAnnee(p.nom, precedente?.annee, annee),
          montantFcfa: p.montantFcfa,
          categorieId: ancienneCategorie ? (parCode.get(ancienneCategorie.code) ?? null) : null,
          modeAttribution: p.modeAttribution,
          nbLaureates: p.nbLaureates,
          description: remplacerAnnee(p.description, precedente?.annee, annee),
          ordre: p.ordre,
        });
      }
      if (anciensPrix.length > 0) repris.push(`${anciensPrix.length} prix`);
    }

    /* --- Textes du bandeau : un par statut. Repris s'ils existent, sinon le
           modèle partagé. L'année y est rafraîchie. --- */
    const defauts = textesPhaseParDefaut(annee);
    const anciensTextes = sourceId
      ? await tx
          .select({ slug: contenus.slug, titre: contenus.titre, blocs: contenus.blocs })
          .from(contenus)
          .where(and(eq(contenus.editionId, sourceId), eq(contenus.type, 'texte_phase')))
      : [];

    for (const [statut, textes] of Object.entries(defauts)) {
      const ancien = anciensTextes.find((t) => t.slug === statut);
      await tx.insert(contenus).values({
        type: 'texte_phase',
        editionId: creee.id,
        slug: statut,
        titre: ancien ? remplacerAnnee(ancien.titre, precedente?.annee, annee) : textes.surtitre,
        blocs: ancien ? remplacerAnnee(ancien.blocs, precedente?.annee, annee) : textes,
        publieLe: new Date(),
      });
    }
    if (anciensTextes.length > 0) repris.push('les textes du bandeau');

    /* --- Questions fréquentes du vote. --- */
    const ancienneFaq = sourceId
      ? await tx
          .select({ blocs: contenus.blocs })
          .from(contenus)
          .where(and(eq(contenus.editionId, sourceId), eq(contenus.type, 'faq')))
          .limit(1)
      : [];

    await tx.insert(contenus).values({
      type: 'faq',
      editionId: creee.id,
      slug: 'faq-vote',
      titre: 'Questions fréquentes sur le vote',
      blocs: ancienneFaq[0]
        ? remplacerAnnee(ancienneFaq[0].blocs, precedente?.annee, annee)
        : { questions: FAQ_VOTE_PAR_DEFAUT },
      publieLe: new Date(),
    });

    // Le journal ne s'écrit que par `audit_append` : le rôle applicatif n'a ni
    // INSERT, ni UPDATE, ni DELETE sur la table.
    await tx.execute(
      raw`select audit_append('admin', ${utilisateurId}, 'edition.creee', 'edition',
                              ${creee.id}, ${JSON.stringify({ annee, repris })}::jsonb)`,
    );

    return creee.id;
  });

  return { ok: true, editionId, annee, repris };
}
