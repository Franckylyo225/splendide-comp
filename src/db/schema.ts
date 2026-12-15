/** Schéma PostgreSQL — Splendide Compétition.
 *
 *  Référence : docs/data-model.md. Trois principes y sont tenus :
 *   1. la candidate est durable, sa participation est annuelle ;
 *   2. tout ce qui varie d'une édition à l'autre est une ligne, pas une constante ;
 *   3. les faits sensibles sont en ajout seul — un vote n'est jamais supprimé mais
 *      invalidé, une note validée n'est plus modifiable, le journal est chaîné.
 *
 *  Les contraintes que Drizzle ne sait pas exprimer (fonction d'audit, déclencheurs,
 *  révocations de droits) vivent dans la migration 0001, écrite à la main.
 */
import { sql } from 'drizzle-orm';
import {
  bigint,
  bigserial,
  boolean,
  check,
  date,
  index,
  inet,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

/* ------------------------------------------------------------------ */
/* Énumérations                                                        */
/* ------------------------------------------------------------------ */

/** Trois modes, et trois seulement : la 1re de la catégorie au classement
 *  final, celle qui a le plus de votes du public, ou un choix à la main. */
export const modeAttribution = pgEnum('mode_attribution', [
  'score_global',
  'vote_public_seul',
  'decision_organisateur',
]);

export const typeConsentement = pgEnum('type_consentement', [
  'nom_photo',
  'video',
  'niveau_etudes',
  'chiffre_affaires',
  'communication_future',
]);

export const fournisseurVideo = pgEnum('fournisseur_video', ['youtube', 'autre']);
export const etatVote = pgEnum('etat_vote', ['valide', 'invalide']);

export const typePartenaire = pgEnum('type_partenaire', [
  'institutionnel',
  'sponsor_leader',
  'sponsor_epreuve',
  'technique',
  'media',
  'personnalite',
]);

export const typeDemande = pgEnum('type_demande', [
  'partenariat',
  'preinscription',
  'contact',
  'presse',
]);
export const etatDemande = pgEnum('etat_demande', ['nouveau', 'en_cours', 'traite', 'sans_suite']);

export const typeContenu = pgEnum('type_contenu', [
  'page',
  'actualite',
  'media_presse',
  'galerie',
  'texte_phase',
  'faq',
]);
export const typeMedia = pgEnum('type_media', ['image', 'video', 'document']);
/** Un seul rôle : Administrateur. Couper un accès remplace la rétrogradation. */
export const roleUtilisateur = pgEnum('role_utilisateur', ['admin']);
export const acteurAudit = pgEnum('acteur_audit', ['admin', 'jure', 'votant', 'systeme']);

/* ------------------------------------------------------------------ */
/* Configuration de l'édition                                          */
/* ------------------------------------------------------------------ */

export const editions = pgTable(
  'editions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    annee: integer('annee').notNull().unique(),
    libelle: text('libelle').notNull(),
    slug: text('slug').notNull().unique(),
    lieuCeremonie: text('lieu_ceremonie'),
    dateCeremonie: date('date_ceremonie'),
    /** Zones, étapes et tout ce qui était paramétrable écran par écran : du
     *  texte libre, saisi par l'équipe. */
    description: text('description'),
    /** La fenêtre de vote vit ici, et nulle part ailleurs. Ce sont ces deux
     *  dates qui déduisent le statut affiché au back-office : avant
     *  l'ouverture on complète, entre les deux on vote, après on note. */
    ouvertureVotes: timestamp('ouverture_votes', { withTimezone: true }),
    fermetureVotes: timestamp('fermeture_votes', { withTimezone: true }),
    partPublic: numeric('part_public', { precision: 4, scale: 3 }).notNull().default('0.500'),
    partJury: numeric('part_jury', { precision: 4, scale: 3 }).notNull().default('0.500'),
    /** L'IP n'est plus la clé d'unicité du vote, seulement un plafond : chez un
     *  opérateur mobile ivoirien, des milliers d'abonnés partagent une adresse. */
    plafondVotesParIpJour: integer('plafond_votes_par_ip_jour').notNull().default(40),
    estPubliee: boolean('est_publiee').notNull().default(false),
    resultatsPubliesLe: timestamp('resultats_publies_le', { withTimezone: true }),
    creeLe: timestamp('cree_le', { withTimezone: true }).notNull().defaultNow(),
    majLe: timestamp('maj_le', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // La somme des deux parts fait 1 : vérifié par la base, pas par un écran.
    check('editions_somme_parts', sql`${t.partPublic} + ${t.partJury} = 1`),
    // Une fenêtre inversée donnerait une édition définitivement « Votes
    // fermés », sans rien signaler : le statut se déduit de ces deux dates.
    check(
      'editions_fenetre_ordonnee',
      sql`${t.ouvertureVotes} is null or ${t.fermetureVotes} is null
          or ${t.ouvertureVotes} < ${t.fermetureVotes}`,
    ),
    check('editions_annee_plausible', sql`${t.annee} between 2024 and 2100`),
  ],
);

export const categories = pgTable(
  'categories',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    editionId: uuid('edition_id')
      .notNull()
      .references(() => editions.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    nom: text('nom').notNull(),
    /** Formulation en mots simples, destinée à la page Candidater. */
    descriptionSimple: text('description_simple'),
    niveauEtudesMin: text('niveau_etudes_min'),
    ordre: integer('ordre').notNull().default(0),
  },
  (t) => [unique('categories_edition_code').on(t.editionId, t.code)],
);

export const prix = pgTable(
  'prix',
  {
  id: uuid('id').defaultRandom().primaryKey(),
  editionId: uuid('edition_id')
    .notNull()
    .references(() => editions.id, { onDelete: 'cascade' }),
  nom: text('nom').notNull(),
  montantFcfa: bigint('montant_fcfa', { mode: 'number' }),
  /** Nul quand le prix concerne toutes les catégories. */
  categorieId: uuid('categorie_id').references(() => categories.id, { onDelete: 'set null' }),
  modeAttribution: modeAttribution('mode_attribution').notNull().default('score_global'),
  nbLaureates: integer('nb_laureates').notNull().default(1),
  description: text('description'),
  ordre: integer('ordre').notNull().default(0),
  /** Le mode `decision_organisateur` ne se déduit de rien : la lauréate est
   *  choisie à la main, donc stockée. Les deux autres modes se calculent. */
  laureateChoisieId: uuid('laureate_choisie_id').references(() => participations.id, {
    onDelete: 'set null',
  }),
  },
  (t) => [
    // Un choix n'a de sens que pour le mode qui l'attend.
    check(
      'prix_choix_manuel_seulement',
      sql`${t.laureateChoisieId} is null or ${t.modeAttribution} = 'decision_organisateur'`,
    ),
  ],
);

/* ------------------------------------------------------------------ */
/* Candidates et participations                                        */
/* ------------------------------------------------------------------ */

export const candidates = pgTable('candidates', {
  id: uuid('id').defaultRandom().primaryKey(),
  prenom: text('prenom').notNull(),
  nom: text('nom').notNull(),
  /** Sert l'URL partagée `/vote/prenom-nom` : immuable après publication. */
  slug: text('slug').notNull().unique(),
  dateNaissance: date('date_naissance'),
  telephone: text('telephone'),
  email: text('email'),
  ville: text('ville'),
  activite: text('activite'),
  photoUrl: text('photo_url'),
  bioCourte: text('bio_courte'),
  reseaux: jsonb('reseaux'),
  /** Référence dans le stockage privé. Jamais exposée par le site public. */
  pieceIdentiteRef: text('piece_identite_ref'),
  pieceIdentiteSupprimeeLe: timestamp('piece_identite_supprimee_le', { withTimezone: true }),
  creeLe: timestamp('cree_le', { withTimezone: true }).notNull().defaultNow(),
  archiveLe: timestamp('archive_le', { withTimezone: true }),
});

export const participations = pgTable(
  'participations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    editionId: uuid('edition_id')
      .notNull()
      .references(() => editions.id, { onDelete: 'cascade' }),
    candidateId: uuid('candidate_id')
      .notNull()
      .references(() => candidates.id, { onDelete: 'restrict' }),
    categorieId: uuid('categorie_id').references(() => categories.id, { onDelete: 'set null' }),
    /** Affiché seulement si le consentement correspondant est accordé. */
    niveauEtudes: text('niveau_etudes'),
    presentation: text('presentation'),
    fournisseurVideo: fournisseurVideo('fournisseur_video').default('youtube'),
    videoRef: text('video_ref'),
    videoVignetteUrl: text('video_vignette_url'),
    photoUrl: text('photo_url'),
    /** La note du jury, saisie par un administrateur. Les jurés ne passent plus
     *  par la plateforme : ils transmettent leurs notes, l'équipe les entre. */
    noteJurySur20: numeric('note_jury_sur20', { precision: 4, scale: 2 }),
    publieeLe: timestamp('publiee_le', { withTimezone: true }),
    ordreAffichage: integer('ordre_affichage').notNull().default(0),
  },
  (t) => [
    unique('participations_edition_candidate').on(t.editionId, t.candidateId),
    index('participations_edition_categorie').on(t.editionId, t.categorieId),
    check('participations_note_sur20', sql`${t.noteJurySur20} is null
      or (${t.noteJurySur20} >= 0 and ${t.noteJurySur20} <= 20)`),
  ],
);

export const consentements = pgTable(
  'consentements',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    participationId: uuid('participation_id')
      .notNull()
      .references(() => participations.id, { onDelete: 'cascade' }),
    type: typeConsentement('type').notNull(),
    accorde: boolean('accorde').notNull().default(false),
    date: timestamp('date', { withTimezone: true }).notNull().defaultNow(),
    /** Scan du document signé, stockage privé. */
    preuveRef: text('preuve_ref'),
    saisiPar: uuid('saisi_par'),
  },
  (t) => [unique('consentements_participation_type').on(t.participationId, t.type)],
);

/* ------------------------------------------------------------------ */
/* Vote                                                                */
/* ------------------------------------------------------------------ */

export const votes = pgTable(
  'votes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    editionId: uuid('edition_id')
      .notNull()
      .references(() => editions.id, { onDelete: 'restrict' }),
    participationId: uuid('participation_id')
      .notNull()
      .references(() => participations.id, { onDelete: 'restrict' }),
    categorieId: uuid('categorie_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    /** L'appareil, identifié par un cookie signé que le serveur pose au premier
     *  passage. Le votant ne peut pas le forger, seulement l'effacer. C'est la
     *  clé d'unicité : « un vote par appareil et par jour ». */
    appareil: text('appareil'),
    /** Jour calendaire ivoirien : l'autre moitié de cette clé. */
    jourVote: date('jour_vote').notNull(),
    creeLe: timestamp('cree_le', { withTimezone: true }).notNull().defaultNow(),
    canalSource: text('canal_source'),
    sourceCandidateId: uuid('source_candidate_id').references(() => candidates.id, {
      onDelete: 'set null',
    }),
    ipTronquee: inet('ip_tronquee'),
    pays: text('pays'),
    empreinteAppareil: text('empreinte_appareil'),
    etat: etatVote('etat').notNull().default('valide'),
    invalideLe: timestamp('invalide_le', { withTimezone: true }),
    invalidePar: uuid('invalide_par'),
    motifInvalidation: text('motif_invalidation'),
  },
  (t) => [
    /** LA contrainte du projet : une voix par appareil et par jour, toutes
     *  catégories confondues (migration 0013). La catégorie reste sur le vote
     *  pour le classement, mais elle ne compte plus dans l'unicité : un
     *  appareil n'a qu'une voix par jour, pas une par catégorie.
     *
     *  Partielle, pour qu'un vote invalidé libère la place sans fausser
     *  l'historique — et pour que les votes d'avant la migration 0009, qui
     *  n'ont pas d'appareil, comptent sans bloquer personne. */
    uniqueIndex('votes_unicite')
      .on(t.editionId, t.appareil, t.jourVote)
      .where(sql`${t.etat} = 'valide' and ${t.appareil} is not null`),
    index('votes_participation_etat').on(t.participationId, t.etat),
    index('votes_edition_cree').on(t.editionId, t.creeLe),
    index('votes_ip_cree').on(t.ipTronquee, t.creeLe),
    index('votes_appareil_cree').on(t.appareil, t.creeLe),
    check('votes_invalidation_motivee', sql`${t.etat} = 'valide' or ${t.motifInvalidation} is not null`),
  ],
);

export const compteursVotes = pgTable('compteurs_votes', {
  participationId: uuid('participation_id')
    .primaryKey()
    .references(() => participations.id, { onDelete: 'cascade' }),
  votesValides: integer('votes_valides').notNull().default(0),
  majLe: timestamp('maj_le', { withTimezone: true }).notNull().defaultNow(),
});

export const anomalies = pgTable(
  'anomalies',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    editionId: uuid('edition_id')
      .notNull()
      .references(() => editions.id, { onDelete: 'cascade' }),
    participationId: uuid('participation_id').references(() => participations.id, {
      onDelete: 'cascade',
    }),
    type: text('type').notNull(),
    score: numeric('score', { precision: 6, scale: 2 }).notNull(),
    details: jsonb('details'),
    detecteeLe: timestamp('detectee_le', { withTimezone: true }).notNull().defaultNow(),
    traiteeLe: timestamp('traitee_le', { withTimezone: true }),
    traiteePar: uuid('traitee_par'),
    decision: text('decision'),
  },
  (t) => [index('anomalies_edition_detectee').on(t.editionId, t.detecteeLe)],
);

/* ------------------------------------------------------------------ */
/* Résultats                                                           */
/* ------------------------------------------------------------------ */

export const resultats = pgTable(
  'resultats',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    editionId: uuid('edition_id')
      .notNull()
      .references(() => editions.id, { onDelete: 'cascade' }),
    prixId: uuid('prix_id')
      .notNull()
      .references(() => prix.id, { onDelete: 'cascade' }),
    participationId: uuid('participation_id')
      .notNull()
      .references(() => participations.id, { onDelete: 'restrict' }),
    rang: integer('rang').notNull().default(1),
    /** Sur 20, pas entre 0 et 1 : la première du vote public obtient
     *  20 × la part publique. `numeric(6,5)` plafonnait à 9,99999 et faisait
     *  échouer la proclamation (migration 0012). */
    scorePublic: numeric('score_public', { precision: 8, scale: 5 }),
    scoreJury: numeric('score_jury', { precision: 8, scale: 5 }),
    scoreCa: numeric('score_ca', { precision: 8, scale: 5 }),
    scoreFinal: numeric('score_final', { precision: 8, scale: 5 }),
    /** Valeurs figées à la clôture : la page publique les lit, elle ne recalcule rien. */
    votesComptes: integer('votes_comptes'),
    noteMoyenne: numeric('note_moyenne', { precision: 6, scale: 3 }),
    caRetenu: bigint('ca_retenu', { mode: 'number' }),
    calculeLe: timestamp('calcule_le', { withTimezone: true }).notNull().defaultNow(),
    publieLe: timestamp('publie_le', { withTimezone: true }),
    calculePar: uuid('calcule_par'),
    /** Racine de la chaîne d'audit au moment du gel : preuve d'intégrité publiable. */
    hashJournalALaCloture: text('hash_journal_a_la_cloture'),
  },
  (t) => [unique('resultats_prix_rang').on(t.prixId, t.rang)],
);

/* ------------------------------------------------------------------ */
/* Partenaires, demandes, contenus                                     */
/* ------------------------------------------------------------------ */

/** Une **seule** liste de partenaires, partagée par tout le site : il n'y a pas
 *  de rattachement à une édition. L'ordre et le rôle affiché vivent donc ici,
 *  sur le partenaire lui-même. */
export const partenaires = pgTable('partenaires', {
  id: uuid('id').defaultRandom().primaryKey(),
  nom: text('nom').notNull(),
  logoUrl: text('logo_url'),
  /** Référence de stockage du logo téléversé, pour le relire et l'effacer.
   *  Nulle pour un logo déposé dans `public/` par un développeur. */
  logoReference: text('logo_reference'),
  siteUrl: text('site_url'),
  type: typePartenaire('type').notNull(),
  description: text('description'),
  /** « Parrain », « Mentor », « Sponsor d'épreuve » : texte libre, affiché tel quel. */
  roleAffiche: text('role_affiche'),
  ordre: integer('ordre').notNull().default(0),
});


export const demandes = pgTable(
  'demandes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    type: typeDemande('type').notNull(),
    organisation: text('organisation'),
    nom: text('nom'),
    fonction: text('fonction'),
    email: text('email'),
    telephone: text('telephone'),
    typePartenariat: text('type_partenariat'),
    budgetIndicatif: text('budget_indicatif'),
    message: text('message'),
    sourcePage: text('source_page'),
    etat: etatDemande('etat').notNull().default('nouveau'),
    assigneeA: uuid('assignee_a'),
    creeLe: timestamp('cree_le', { withTimezone: true }).notNull().defaultNow(),
    traiteLe: timestamp('traite_le', { withTimezone: true }),
    consentementContact: boolean('consentement_contact').notNull().default(false),
    ipTronquee: inet('ip_tronquee'),
  },
  (t) => [index('demandes_type_etat').on(t.type, t.etat)],
);

export const contenus = pgTable(
  'contenus',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    type: typeContenu('type').notNull(),
    editionId: uuid('edition_id').references(() => editions.id, { onDelete: 'cascade' }),
    slug: text('slug').notNull(),
    titre: text('titre'),
    chapo: text('chapo'),
    /** Blocs typés : c'est ce qui rend les textes de phase modifiables sans déploiement. */
    blocs: jsonb('blocs'),
    imageCouverture: text('image_couverture'),
    publieLe: timestamp('publie_le', { withTimezone: true }),
    auteurId: uuid('auteur_id'),
    majLe: timestamp('maj_le', { withTimezone: true }).notNull().defaultNow(),
    seoTitre: text('seo_titre'),
    seoDescription: text('seo_description'),
  },
  (t) => [unique('contenus_type_edition_slug').on(t.type, t.editionId, t.slug)],
);

export const medias = pgTable('medias', {
  id: uuid('id').defaultRandom().primaryKey(),
  contenuId: uuid('contenu_id').references(() => contenus.id, { onDelete: 'cascade' }),
  editionId: uuid('edition_id').references(() => editions.id, { onDelete: 'cascade' }),
  type: typeMedia('type').notNull(),
  url: text('url').notNull(),
  largeur: integer('largeur'),
  hauteur: integer('hauteur'),
  alt: text('alt'),
  legende: text('legende'),
  credit: text('credit'),
  poidsOctets: integer('poids_octets'),
});

/* ------------------------------------------------------------------ */
/* Back-office et journal d'audit                                      */
/* ------------------------------------------------------------------ */

export const utilisateurs = pgTable('utilisateurs', {
  id: uuid('id').defaultRandom().primaryKey(),
  nom: text('nom').notNull(),
  email: text('email').notNull().unique(),
  /** Un seul rôle : la colonne reste pour ne pas réécrire le journal d'audit,
   *  qui porte des lignes où elle avait un sens. */
  role: roleUtilisateur('role').notNull().default('admin'),
  motDePasseHash: text('mot_de_passe_hash').notNull(),
  deuxFacteursActif: boolean('deux_facteurs_actif').notNull().default(false),
  deuxFacteursSecret: text('deux_facteurs_secret'),
  /** Photo de profil. Deux colonnes, parce que ce sont deux choses :
   *  `photo_url` est ce que l'écran affiche, `photo_reference` ce que le port
   *  de stockage sait relire et supprimer. Les deux ne coïncident que pour
   *  l'adaptateur local ; en production, l'URL est celle d'un CDN. */
  photoUrl: text('photo_url'),
  photoReference: text('photo_reference'),
  derniereConnexionLe: timestamp('derniere_connexion_le', { withTimezone: true }),
  desactiveLe: timestamp('desactive_le', { withTimezone: true }),
});

/** Journal en ajout seul. Les droits d'UPDATE et de DELETE sont révoqués pour le
 *  rôle applicatif par la migration 0001, et l'écriture passe exclusivement par la
 *  fonction SQL `audit_append()`, qui calcule la chaîne de hachage. */
export const journalAudit = pgTable(
  'journal_audit',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    creeLe: timestamp('cree_le', { withTimezone: true }).notNull().defaultNow(),
    acteurType: acteurAudit('acteur_type').notNull(),
    acteurId: text('acteur_id'),
    action: text('action').notNull(),
    cibleType: text('cible_type'),
    cibleId: text('cible_id'),
    details: jsonb('details'),
    ipTronquee: inet('ip_tronquee'),
    hashPrecedent: text('hash_precedent'),
    hash: text('hash').notNull(),
  },
  (t) => [index('journal_action_cree').on(t.action, t.creeLe)],
);
