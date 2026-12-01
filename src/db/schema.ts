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

export const phaseEdition = pgEnum('phase_edition', [
  'competition_en_cours',
  'votes_ouverts',
  'votes_clos',
  'resultats',
  'archivee',
]);

export const codePhase = pgEnum('code_phase', [
  'inscription',
  'journees_splendide',
  'qualification',
  'prospection',
  'demi_finale',
  'finale_digitale',
  'ceremonie',
]);

export const modeAttribution = pgEnum('mode_attribution', [
  'score_global',
  'vote_public_seul',
  'jury_seul',
  'decision_organisateur',
]);

export const periodeVote = pgEnum('periode_vote', ['jour']);
export const porteeVote = pgEnum('portee_vote', ['par_categorie', 'global']);
export const canalOtp = pgEnum('canal_otp', ['whatsapp', 'sms']);
export const affichageCompteurs = pgEnum('affichage_compteurs', [
  'masques',
  'visibles',
  'masques_derniere_journee',
]);

export const statutParticipation = pgEnum('statut_participation', [
  'inscrite',
  'retenue',
  'qualifiee',
  'demi_finaliste',
  'finaliste',
  'laureate',
  'retiree',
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
export const etatNote = pgEnum('etat_note', ['brouillon', 'validee', 'verrouillee']);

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
export const roleUtilisateur = pgEnum('role_utilisateur', ['super_admin', 'editeur', 'moderateur']);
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
    regionHonneur: text('region_honneur'),
    lieuCeremonie: text('lieu_ceremonie'),
    dateCeremonie: date('date_ceremonie'),
    phaseCourante: phaseEdition('phase_courante').notNull().default('competition_en_cours'),
    /** Bandeau d'une phase concurrente affiché en second (brief V23). */
    bandeauSecondaire: jsonb('bandeau_secondaire'),
    nbFinalistesParCategorie: integer('nb_finalistes_par_categorie').notNull().default(10),
    poidsPublic: numeric('poids_public', { precision: 4, scale: 3 }).notNull().default('0.300'),
    poidsJury: numeric('poids_jury', { precision: 4, scale: 3 }).notNull().default('0.500'),
    poidsCa: numeric('poids_ca', { precision: 4, scale: 3 }).notNull().default('0.200'),
    estPubliee: boolean('est_publiee').notNull().default(false),
    resultatsPubliesLe: timestamp('resultats_publies_le', { withTimezone: true }),
    creeLe: timestamp('cree_le', { withTimezone: true }).notNull().defaultNow(),
    majLe: timestamp('maj_le', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // La somme des pondérations fait 1 : vérifié par la base, pas par un écran.
    check('editions_somme_poids', sql`${t.poidsPublic} + ${t.poidsJury} + ${t.poidsCa} = 1`),
    check('editions_annee_plausible', sql`${t.annee} between 2024 and 2100`),
  ],
);

export const zones = pgTable(
  'zones',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    editionId: uuid('edition_id')
      .notNull()
      .references(() => editions.id, { onDelete: 'cascade' }),
    nom: text('nom').notNull(),
    slug: text('slug').notNull(),
    ordre: integer('ordre').notNull().default(0),
    nbQualifiees: integer('nb_qualifiees'),
    nbProspection: integer('nb_prospection'),
  },
  (t) => [unique('zones_edition_slug').on(t.editionId, t.slug)],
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

export const phases = pgTable(
  'phases',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    editionId: uuid('edition_id')
      .notNull()
      .references(() => editions.id, { onDelete: 'cascade' }),
    code: codePhase('code').notNull(),
    nom: text('nom').notNull(),
    description: text('description'),
    dateDebut: date('date_debut'),
    dateFin: date('date_fin'),
    /** Texte libre quand la durée n'est pas tranchée : « 2 mois », « À confirmer ». */
    dureeAffichee: text('duree_affichee'),
    categoriesConcernees: text('categories_concernees').array(),
    /** Permet de masquer la demi-finale de vente publique (brief V8). */
    estActive: boolean('est_active').notNull().default(true),
    ordre: integer('ordre').notNull().default(0),
  },
  (t) => [unique('phases_edition_code').on(t.editionId, t.code)],
);

export const prix = pgTable('prix', {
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
});

export const reglesDeVote = pgTable(
  'regles_de_vote',
  {
    editionId: uuid('edition_id')
      .primaryKey()
      .references(() => editions.id, { onDelete: 'cascade' }),
    ouverture: timestamp('ouverture', { withTimezone: true }),
    fermeture: timestamp('fermeture', { withTimezone: true }),
    votesParPeriode: integer('votes_par_periode').notNull().default(1),
    periode: periodeVote('periode').notNull().default('jour'),
    portee: porteeVote('portee').notNull().default('par_categorie'),
    /** Indicatifs autorisés, sans le « + ». Côte d'Ivoire et diaspora (brief V3). */
    indicatifsAutorises: text('indicatifs_autorises').array().notNull(),
    exigeOtp: boolean('exige_otp').notNull().default(true),
    canalOtpPrimaire: canalOtp('canal_otp_primaire').notNull().default('whatsapp'),
    canalOtpRepli: canalOtp('canal_otp_repli').notNull().default('sms'),
    dureeSessionJours: integer('duree_session_jours').notNull().default(30),
    affichageCompteurs: affichageCompteurs('affichage_compteurs').notNull().default('masques'),
    plafondVotesParIpJour: integer('plafond_votes_par_ip_jour').notNull().default(40),
    plafondOtpParIpHeure: integer('plafond_otp_par_ip_heure').notNull().default(5),
    validiteCodeSecondes: integer('validite_code_secondes').notNull().default(300),
    tentativesCodeMax: integer('tentatives_code_max').notNull().default(3),
    reglementVersion: text('reglement_version'),
    reglementUrl: text('reglement_url'),
  },
  (t) => [
    check('regles_fenetre_ordonnee', sql`${t.fermeture} is null or ${t.ouverture} < ${t.fermeture}`),
    check('regles_votes_par_periode', sql`${t.votesParPeriode} >= 1`),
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
    zoneId: uuid('zone_id').references(() => zones.id, { onDelete: 'set null' }),
    categorieId: uuid('categorie_id').references(() => categories.id, { onDelete: 'set null' }),
    statut: statutParticipation('statut').notNull().default('inscrite'),
    /** Affiché seulement si le consentement correspondant est accordé. */
    niveauEtudes: text('niveau_etudes'),
    presentation: text('presentation'),
    fournisseurVideo: fournisseurVideo('fournisseur_video').default('youtube'),
    videoRef: text('video_ref'),
    videoVignetteUrl: text('video_vignette_url'),
    photoUrl: text('photo_url'),
    /** Saisi par l'administration ; sert au classement même sans consentement d'affichage. */
    caCompetitionFcfa: bigint('ca_competition_fcfa', { mode: 'number' }),
    publieeLe: timestamp('publiee_le', { withTimezone: true }),
    ordreAffichage: integer('ordre_affichage').notNull().default(0),
  },
  (t) => [
    unique('participations_edition_candidate').on(t.editionId, t.candidateId),
    index('participations_edition_statut').on(t.editionId, t.statut),
    index('participations_edition_categorie').on(t.editionId, t.categorieId),
    index('participations_edition_zone').on(t.editionId, t.zoneId),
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

export const votants = pgTable('votants', {
  id: uuid('id').defaultRandom().primaryKey(),
  /** HMAC-SHA-256 du numéro E.164. Le numéro en clair n'est jamais stocké. */
  telephoneHash: text('telephone_hash').notNull().unique(),
  /** Quatre derniers chiffres, pour que le support puisse reconnaître un numéro. */
  telephone4: text('telephone_4'),
  indicatifPays: text('indicatif_pays'),
  premiereVerifLe: timestamp('premiere_verif_le', { withTimezone: true }).notNull().defaultNow(),
  derniereVerifLe: timestamp('derniere_verif_le', { withTimezone: true }).notNull().defaultNow(),
  nbVotesTotal: integer('nb_votes_total').notNull().default(0),
  estBloque: boolean('est_bloque').notNull().default(false),
  motifBlocage: text('motif_blocage'),
});

export const otpDemandes = pgTable(
  'otp_demandes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    telephoneHash: text('telephone_hash').notNull(),
    participationId: uuid('participation_id')
      .notNull()
      .references(() => participations.id, { onDelete: 'cascade' }),
    categorieId: uuid('categorie_id').references(() => categories.id, { onDelete: 'set null' }),
    codeHash: text('code_hash').notNull(),
    canal: canalOtp('canal').notNull(),
    envoyeLe: timestamp('envoye_le', { withTimezone: true }).notNull().defaultNow(),
    expireLe: timestamp('expire_le', { withTimezone: true }).notNull(),
    tentatives: integer('tentatives').notNull().default(0),
    /** Consommation unique : c'est ce champ qui garantit l'idempotence du vote. */
    valideLe: timestamp('valide_le', { withTimezone: true }),
    ipTronquee: inet('ip_tronquee'),
    empreinteAppareil: text('empreinte_appareil'),
    coutUnitaire: numeric('cout_unitaire', { precision: 10, scale: 5 }),
    fournisseurRef: text('fournisseur_ref'),
  },
  (t) => [
    index('otp_telephone_envoye').on(t.telephoneHash, t.envoyeLe),
    index('otp_expire').on(t.expireLe),
  ],
);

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
    votantId: uuid('votant_id')
      .references(() => votants.id, { onDelete: 'restrict' }),
    /** Jour calendaire ivoirien : clé de la règle « un vote par jour ». */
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
    /** LA contrainte du projet : une voix par IP, par catégorie, par jour.
     *  Partielle, pour qu'un vote invalidé libère la place sans fausser l'historique. */
    uniqueIndex('votes_unicite')
      .on(t.editionId, t.ipTronquee, t.categorieId, t.jourVote)
      .where(sql`${t.etat} = 'valide' and ${t.ipTronquee} is not null`),
    index('votes_participation_etat').on(t.participationId, t.etat),
    index('votes_edition_cree').on(t.editionId, t.creeLe),
    index('votes_ip_cree').on(t.ipTronquee, t.creeLe),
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
/* Jury                                                                */
/* ------------------------------------------------------------------ */

export const jures = pgTable('jures', {
  id: uuid('id').defaultRandom().primaryKey(),
  editionId: uuid('edition_id')
    .notNull()
    .references(() => editions.id, { onDelete: 'cascade' }),
  nom: text('nom').notNull(),
  fonction: text('fonction'),
  email: text('email').notNull(),
  telephone: text('telephone'),
  photoUrl: text('photo_url'),
  /** Affichage du juré sur la page de l'édition. */
  publie: boolean('publie').notNull().default(false),
  categoriesAffectees: uuid('categories_affectees').array().notNull().default(sql`'{}'::uuid[]`),
  tokenInvitation: text('token_invitation'),
  tokenExpireLe: timestamp('token_expire_le', { withTimezone: true }),
  derniereConnexionLe: timestamp('derniere_connexion_le', { withTimezone: true }),
  notationClotureeLe: timestamp('notation_cloturee_le', { withTimezone: true }),
});

export const criteresJury = pgTable('criteres_jury', {
  id: uuid('id').defaultRandom().primaryKey(),
  editionId: uuid('edition_id')
    .notNull()
    .references(() => editions.id, { onDelete: 'cascade' }),
  nom: text('nom').notNull(),
  aide: text('aide'),
  poids: integer('poids').notNull().default(1),
  noteMax: integer('note_max').notNull().default(10),
  ordre: integer('ordre').notNull().default(0),
  /** Verrouillé dès que la notation a commencé : la grille ne bouge plus. */
  verrouilleLe: timestamp('verrouille_le', { withTimezone: true }),
});

export const notes = pgTable(
  'notes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    jureId: uuid('jure_id')
      .notNull()
      .references(() => jures.id, { onDelete: 'cascade' }),
    participationId: uuid('participation_id')
      .notNull()
      .references(() => participations.id, { onDelete: 'cascade' }),
    critereId: uuid('critere_id')
      .notNull()
      .references(() => criteresJury.id, { onDelete: 'cascade' }),
    valeur: numeric('valeur', { precision: 5, scale: 2 }).notNull(),
    commentaire: text('commentaire'),
    etat: etatNote('etat').notNull().default('brouillon'),
    valideeLe: timestamp('validee_le', { withTimezone: true }),
    majLe: timestamp('maj_le', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique('notes_jure_participation_critere').on(t.jureId, t.participationId, t.critereId),
    index('notes_participation_etat').on(t.participationId, t.etat),
  ],
);

/** En-tête d'une notation : une ligne par juré et par finaliste, pour porter
 *  le commentaire d'ensemble. L'état de la notation reste déduit des `notes`
 *  elles-mêmes : une seule source de vérité. */
export const notations = pgTable(
  'notations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    jureId: uuid('jure_id')
      .notNull()
      .references(() => jures.id, { onDelete: 'cascade' }),
    participationId: uuid('participation_id')
      .notNull()
      .references(() => participations.id, { onDelete: 'cascade' }),
    commentaireGlobal: text('commentaire_global'),
    /** Reprise de la vidéo, en secondes : le juré retrouve où il s'était arrêté. */
    videoPositionSecondes: integer('video_position_secondes'),
    majLe: timestamp('maj_le', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique('notations_jure_participation').on(t.jureId, t.participationId)],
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
    scorePublic: numeric('score_public', { precision: 6, scale: 5 }),
    scoreJury: numeric('score_jury', { precision: 6, scale: 5 }),
    scoreCa: numeric('score_ca', { precision: 6, scale: 5 }),
    scoreFinal: numeric('score_final', { precision: 6, scale: 5 }),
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
  role: roleUtilisateur('role').notNull(),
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
