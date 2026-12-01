import { and, asc, desc, eq, ne, sql as raw } from 'drizzle-orm';
import { db } from '@/db/client';
import {
  categories,
  contenus,
  criteresJury,
  editions,
  phases,
  prix,
  reglesDeVote,
} from '@/db/schema';
import {
  CATEGORIES_PAR_DEFAUT,
  CRITERES_PAR_DEFAUT,
  ETAPES_PAR_DEFAUT,
  FAQ_VOTE_PAR_DEFAUT,
  INDICATIFS_PAR_DEFAUT,
  textesPhaseParDefaut,
} from '@/modules/edition/modele';

/** Création d'une édition par l'équipe, depuis le back-office.
 *
 *  Le site n'invente jamais une édition : tant que personne ne l'a créée et
 *  mise en ligne, il reste « sans compétition » et montre les archives. Cette
 *  fonction fabrique l'édition entière en une seule transaction — catégories,
 *  étapes, prix, grille du jury, règles de vote, textes du bandeau,
 *  partenaires — pour qu'il n'existe jamais d'édition à moitié créée.
 *
 *  Par défaut, tout ce qui peut être repris de l'édition précédente l'est : une
 *  édition se ressemble d'une année à l'autre, et retaper six critères de jury
 *  à la main est le meilleur moyen d'en oublier un. Ce qui est propre à une
 *  année — les dates des étapes, les finalistes, le jury — n'est jamais copié.
 *
 *  L'édition naît **brouillon** (`est_publiee = false`, phase `competition_en_cours`) :
 *  elle est invisible du public jusqu'à la mise en ligne explicite.
 */

export type RepriseEdition = {
  categories: boolean;
  etapes: boolean;
  prix: boolean;
  criteres: boolean;
  textes: boolean;
};

export type EntreeNouvelleEdition = {
  annee: number;
  libelle: string;
  regionHonneur: string | null;
  lieuCeremonie: string | null;
  /** Format `AAAA-MM-JJ`, ou nul tant que la date n'est pas arrêtée. */
  dateCeremonie: string | null;
  nbFinalistesParCategorie: number;
  /** En pourcentage entier : la somme doit faire exactement 100. */
  poids: { jury: number; public: number; ca: number };
  ouverture: Date | null;
  fermeture: Date | null;
  affichageCompteurs: 'masques' | 'visibles' | 'masques_derniere_journee';
  exigeOtp: boolean;
  reprises: RepriseEdition;
};

export type ResultatCreation =
  | { ok: true; editionId: string; annee: number; repris: string[] }
  | { ok: false; message: string };

/** Un texte repris de l'édition précédente parle de son année : « Inscriptions
 *  2025 ouvertes » n'a rien à faire sur le site de l'édition 2026. On remplace
 *  donc l'année dans les textes copiés. C'est volontairement grossier — un
 *  « 2025 » qui désignait vraiment l'édition passée sera réécrit aussi — mais
 *  ces textes sont faits pour être relus et modifiés en back-office, et une
 *  année fausse dans le bandeau d'accueil se voit tout de suite. */
export function remplacerAnnee<T>(valeur: T, ancienne: number | undefined, nouvelle: number): T {
  if (!ancienne || ancienne === nouvelle || valeur == null) return valeur;
  return JSON.parse(
    JSON.stringify(valeur).replaceAll(String(ancienne), String(nouvelle)),
  ) as T;
}

/** L'édition la plus récente, hors celle qu'on est en train de créer : c'est
 *  d'elle que la nouvelle édition hérite sa configuration. */
export async function editionPrecedente(annee?: number) {
  const [ligne] = await db
    .select({ edition: editions, regles: reglesDeVote })
    .from(editions)
    .leftJoin(reglesDeVote, eq(reglesDeVote.editionId, editions.id))
    .where(annee === undefined ? undefined : ne(editions.annee, annee))
    .orderBy(desc(editions.annee))
    .limit(1);
  return ligne ?? null;
}

/** L'année proposée par défaut à l'écran : l'année suivant la dernière édition
 *  enregistrée, sans jamais descendre sous l'année en cours. */
export async function anneeProposee(maintenant: Date = new Date()): Promise<number> {
  const [derniere] = await db
    .select({ annee: editions.annee })
    .from(editions)
    .orderBy(desc(editions.annee))
    .limit(1);
  return Math.max(maintenant.getUTCFullYear(), (derniere?.annee ?? maintenant.getUTCFullYear() - 1) + 1);
}

export async function creerEdition(
  entree: EntreeNouvelleEdition,
  utilisateurId: string,
): Promise<ResultatCreation> {
  const { annee, poids } = entree;

  if (!Number.isInteger(annee) || annee < 2024 || annee > 2100) {
    return { ok: false, message: 'L’année doit être un nombre entre 2024 et 2100.' };
  }
  if (poids.jury + poids.public + poids.ca !== 100) {
    return {
      ok: false,
      message: `La somme des pondérations fait ${
        poids.jury + poids.public + poids.ca
      } % : elle doit faire exactement 100 %.`,
    };
  }
  if (entree.nbFinalistesParCategorie < 1 || entree.nbFinalistesParCategorie > 100) {
    return { ok: false, message: 'Le nombre de finalistes par catégorie doit être entre 1 et 100.' };
  }
  if (entree.ouverture && entree.fermeture && entree.ouverture >= entree.fermeture) {
    return { ok: false, message: 'La clôture des votes doit être postérieure à l’ouverture.' };
  }
  if (entree.fermeture && !entree.ouverture) {
    return { ok: false, message: 'Une clôture sans ouverture : renseignez les deux dates, ou aucune.' };
  }

  const [existante] = await db
    .select({ id: editions.id })
    .from(editions)
    .where(eq(editions.annee, annee))
    .limit(1);
  if (existante) {
    return {
      ok: false,
      message: `L’édition ${annee} existe déjà. Choisissez une autre année, ou configurez celle qui existe.`,
    };
  }

  const precedente = await editionPrecedente(annee);
  const sourceId = precedente?.edition.id;
  const repris: string[] = [];

  const editionId = await db.transaction(async (tx) => {
    const [creee] = await tx
      .insert(editions)
      .values({
        annee,
        libelle: entree.libelle.trim() || `Édition ${annee}`,
        slug: String(annee),
        regionHonneur: entree.regionHonneur?.trim() || null,
        lieuCeremonie: entree.lieuCeremonie?.trim() || null,
        dateCeremonie: entree.dateCeremonie || null,
        phaseCourante: 'competition_en_cours',
        estPubliee: false,
        nbFinalistesParCategorie: entree.nbFinalistesParCategorie,
        poidsJury: (poids.jury / 100).toFixed(3),
        poidsPublic: (poids.public / 100).toFixed(3),
        poidsCa: (poids.ca / 100).toFixed(3),
      })
      .returning({ id: editions.id });

    /* --- Catégories. Les codes servent à retrouver les prix par catégorie. --- */
    const anciennes =
      sourceId && entree.reprises.categories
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

    /* --- Étapes. Jamais les dates : elles appartiennent à l'année passée. --- */
    const anciennesEtapes =
      sourceId && entree.reprises.etapes
        ? await tx.select().from(phases).where(eq(phases.editionId, sourceId)).orderBy(asc(phases.ordre))
        : [];
    const etapes =
      anciennesEtapes.length > 0
        ? anciennesEtapes.map((p, i) => ({
            code: p.code,
            nom: p.nom,
            description: p.description,
            dureeAffichee: p.dureeAffichee,
            estActive: p.estActive,
            ordre: p.ordre ?? i + 1,
          }))
        : ETAPES_PAR_DEFAUT.map((e, i) => ({ ...e, ordre: i + 1 }));
    if (anciennesEtapes.length > 0) repris.push(`${anciennesEtapes.length} étapes`);

    for (const e of etapes) {
      await tx.insert(phases).values({
        editionId: creee.id,
        code: e.code,
        nom: e.nom,
        description: e.description,
        dureeAffichee: e.dureeAffichee,
        estActive: e.estActive,
        ordre: e.ordre,
        // La fenêtre de vote saisie ici est celle de la finale digitale :
        // l'étape et les règles de vote ne doivent pas se contredire.
        dateDebut:
          e.code === 'finale_digitale' && entree.ouverture
            ? entree.ouverture.toISOString().slice(0, 10)
            : null,
        dateFin:
          e.code === 'finale_digitale' && entree.fermeture
            ? entree.fermeture.toISOString().slice(0, 10)
            : null,
      });
    }

    /* --- Prix. Les montants changent d'une année à l'autre : ils sont repris
           de l'édition précédente, puis relus par l'équipe (brief V10). --- */
    if (sourceId && entree.reprises.prix) {
      const anciensPrix = await tx
        .select()
        .from(prix)
        .where(eq(prix.editionId, sourceId))
        .orderBy(asc(prix.ordre));

      const anciennesCategories = await tx
        .select({ id: categories.id, code: categories.code })
        .from(categories)
        .where(eq(categories.editionId, sourceId));
      const codeParId = new Map(anciennesCategories.map((c) => [c.id, c.code]));

      for (const p of anciensPrix) {
        const code = p.categorieId ? codeParId.get(p.categorieId) : undefined;
        await tx.insert(prix).values({
          editionId: creee.id,
          nom: p.nom,
          montantFcfa: p.montantFcfa,
          categorieId: code ? (parCode.get(code) ?? null) : null,
          modeAttribution: p.modeAttribution,
          nbLaureates: p.nbLaureates,
          description: p.description,
          ordre: p.ordre,
        });
      }
      if (anciensPrix.length > 0) repris.push(`${anciensPrix.length} prix`);
    }

    /* --- Grille du jury. Jamais les jurés : ils sont nommés chaque année. --- */
    if (entree.reprises.criteres) {
      const anciensCriteres = sourceId
        ? await tx
            .select()
            .from(criteresJury)
            .where(eq(criteresJury.editionId, sourceId))
            .orderBy(asc(criteresJury.ordre))
        : [];
      const grille =
        anciensCriteres.length > 0
          ? anciensCriteres.map((c, i) => ({
              nom: c.nom,
              aide: c.aide,
              poids: c.poids,
              noteMax: c.noteMax,
              ordre: c.ordre ?? i + 1,
            }))
          : CRITERES_PAR_DEFAUT.map((c, i) => ({ ...c, ordre: i + 1 }));
      for (const c of grille) {
        await tx.insert(criteresJury).values({ ...c, editionId: creee.id });
      }
      if (anciensCriteres.length > 0) repris.push(`${anciensCriteres.length} critères du jury`);
    }

    /* --- Règles de vote. --- */
    await tx.insert(reglesDeVote).values({
      editionId: creee.id,
      ouverture: entree.ouverture,
      fermeture: entree.fermeture,
      indicatifsAutorises: precedente?.regles?.indicatifsAutorises ?? INDICATIFS_PAR_DEFAUT,
      exigeOtp: entree.exigeOtp,
      affichageCompteurs: entree.affichageCompteurs,
      reglementVersion: `v1 · édition ${annee}`,
    });

    /* --- Textes du bandeau, une entrée par phase, et questions du vote. --- */
    const defauts = textesPhaseParDefaut(annee);
    const anciensTextes =
      sourceId && entree.reprises.textes
        ? await tx
            .select({ slug: contenus.slug, titre: contenus.titre, blocs: contenus.blocs })
            .from(contenus)
            .where(and(eq(contenus.editionId, sourceId), eq(contenus.type, 'texte_phase')))
        : [];
    const parSlug = new Map(anciensTextes.map((t) => [t.slug, t]));

    for (const [phase, textes] of Object.entries(defauts)) {
      const ancien = parSlug.get(phase);
      await tx.insert(contenus).values({
        type: 'texte_phase',
        editionId: creee.id,
        slug: phase,
        titre: ancien ? remplacerAnnee(ancien.titre, precedente?.edition.annee, annee) : textes.surtitre,
        blocs: ancien ? remplacerAnnee(ancien.blocs, precedente?.edition.annee, annee) : textes,
        publieLe: new Date(),
      });
    }
    if (anciensTextes.length > 0) repris.push('les textes du bandeau');

    const [ancienneFaq] = sourceId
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
      titre: 'Questions sur le vote',
      blocs: ancienneFaq
        ? remplacerAnnee(ancienneFaq.blocs, precedente?.edition.annee, annee)
        : { questions: FAQ_VOTE_PAR_DEFAUT },
      publieLe: new Date(),
    });

    await tx.execute(
      raw`select audit_append('admin'::acteur_audit, ${utilisateurId},
                              'edition.creee', 'edition', ${creee.id},
                              ${JSON.stringify({
                                annee,
                                reprise_de: precedente?.edition.annee ?? null,
                                poids,
                              })}::jsonb)`,
    );

    return creee.id;
  });

  return { ok: true, editionId, annee, repris };
}
