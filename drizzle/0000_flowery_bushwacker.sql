CREATE TYPE "public"."acteur_audit" AS ENUM('admin', 'jure', 'votant', 'systeme');--> statement-breakpoint
CREATE TYPE "public"."affichage_compteurs" AS ENUM('masques', 'visibles', 'masques_derniere_journee');--> statement-breakpoint
CREATE TYPE "public"."canal_otp" AS ENUM('whatsapp', 'sms');--> statement-breakpoint
CREATE TYPE "public"."code_phase" AS ENUM('inscription', 'journees_splendide', 'qualification', 'prospection', 'demi_finale', 'finale_digitale', 'ceremonie');--> statement-breakpoint
CREATE TYPE "public"."etat_demande" AS ENUM('nouveau', 'en_cours', 'traite', 'sans_suite');--> statement-breakpoint
CREATE TYPE "public"."etat_note" AS ENUM('brouillon', 'validee', 'verrouillee');--> statement-breakpoint
CREATE TYPE "public"."etat_vote" AS ENUM('valide', 'invalide');--> statement-breakpoint
CREATE TYPE "public"."fournisseur_video" AS ENUM('youtube', 'autre');--> statement-breakpoint
CREATE TYPE "public"."mode_attribution" AS ENUM('score_global', 'vote_public_seul', 'jury_seul', 'decision_organisateur');--> statement-breakpoint
CREATE TYPE "public"."periode_vote" AS ENUM('jour');--> statement-breakpoint
CREATE TYPE "public"."phase_edition" AS ENUM('hors_saison', 'inscriptions_ouvertes', 'competition_en_cours', 'votes_ouverts', 'votes_clos', 'resultats');--> statement-breakpoint
CREATE TYPE "public"."portee_vote" AS ENUM('par_categorie', 'global');--> statement-breakpoint
CREATE TYPE "public"."role_utilisateur" AS ENUM('super_admin', 'editeur', 'moderateur');--> statement-breakpoint
CREATE TYPE "public"."statut_participation" AS ENUM('inscrite', 'retenue', 'qualifiee', 'demi_finaliste', 'finaliste', 'laureate', 'retiree');--> statement-breakpoint
CREATE TYPE "public"."type_consentement" AS ENUM('nom_photo', 'video', 'niveau_etudes', 'chiffre_affaires', 'communication_future');--> statement-breakpoint
CREATE TYPE "public"."type_contenu" AS ENUM('page', 'actualite', 'media_presse', 'galerie', 'texte_phase', 'faq');--> statement-breakpoint
CREATE TYPE "public"."type_demande" AS ENUM('partenariat', 'preinscription', 'contact', 'presse');--> statement-breakpoint
CREATE TYPE "public"."type_media" AS ENUM('image', 'video', 'document');--> statement-breakpoint
CREATE TYPE "public"."type_partenaire" AS ENUM('institutionnel', 'sponsor_leader', 'sponsor_epreuve', 'technique', 'media', 'personnalite');--> statement-breakpoint
CREATE TABLE "anomalies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"edition_id" uuid NOT NULL,
	"participation_id" uuid,
	"type" text NOT NULL,
	"score" numeric(6, 2) NOT NULL,
	"details" jsonb,
	"detectee_le" timestamp with time zone DEFAULT now() NOT NULL,
	"traitee_le" timestamp with time zone,
	"traitee_par" uuid,
	"decision" text
);
--> statement-breakpoint
CREATE TABLE "candidates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"prenom" text NOT NULL,
	"nom" text NOT NULL,
	"slug" text NOT NULL,
	"date_naissance" date,
	"telephone" text,
	"email" text,
	"ville" text,
	"activite" text,
	"photo_url" text,
	"bio_courte" text,
	"reseaux" jsonb,
	"piece_identite_ref" text,
	"piece_identite_supprimee_le" timestamp with time zone,
	"cree_le" timestamp with time zone DEFAULT now() NOT NULL,
	"archive_le" timestamp with time zone,
	CONSTRAINT "candidates_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"edition_id" uuid NOT NULL,
	"code" text NOT NULL,
	"nom" text NOT NULL,
	"description_simple" text,
	"niveau_etudes_min" text,
	"ordre" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "categories_edition_code" UNIQUE("edition_id","code")
);
--> statement-breakpoint
CREATE TABLE "compteurs_votes" (
	"participation_id" uuid PRIMARY KEY NOT NULL,
	"votes_valides" integer DEFAULT 0 NOT NULL,
	"maj_le" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "consentements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"participation_id" uuid NOT NULL,
	"type" "type_consentement" NOT NULL,
	"accorde" boolean DEFAULT false NOT NULL,
	"date" timestamp with time zone DEFAULT now() NOT NULL,
	"preuve_ref" text,
	"saisi_par" uuid,
	CONSTRAINT "consentements_participation_type" UNIQUE("participation_id","type")
);
--> statement-breakpoint
CREATE TABLE "contenus" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" "type_contenu" NOT NULL,
	"edition_id" uuid,
	"slug" text NOT NULL,
	"titre" text,
	"chapo" text,
	"blocs" jsonb,
	"image_couverture" text,
	"publie_le" timestamp with time zone,
	"auteur_id" uuid,
	"maj_le" timestamp with time zone DEFAULT now() NOT NULL,
	"seo_titre" text,
	"seo_description" text,
	CONSTRAINT "contenus_type_edition_slug" UNIQUE("type","edition_id","slug")
);
--> statement-breakpoint
CREATE TABLE "criteres_jury" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"edition_id" uuid NOT NULL,
	"nom" text NOT NULL,
	"aide" text,
	"poids" integer DEFAULT 1 NOT NULL,
	"note_max" integer DEFAULT 10 NOT NULL,
	"ordre" integer DEFAULT 0 NOT NULL,
	"verrouille_le" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "demandes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" "type_demande" NOT NULL,
	"organisation" text,
	"nom" text,
	"fonction" text,
	"email" text,
	"telephone" text,
	"type_partenariat" text,
	"budget_indicatif" text,
	"message" text,
	"source_page" text,
	"etat" "etat_demande" DEFAULT 'nouveau' NOT NULL,
	"assignee_a" uuid,
	"cree_le" timestamp with time zone DEFAULT now() NOT NULL,
	"traite_le" timestamp with time zone,
	"consentement_contact" boolean DEFAULT false NOT NULL,
	"ip_tronquee" "inet"
);
--> statement-breakpoint
CREATE TABLE "editions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"annee" integer NOT NULL,
	"libelle" text NOT NULL,
	"slug" text NOT NULL,
	"region_honneur" text,
	"lieu_ceremonie" text,
	"date_ceremonie" date,
	"phase_courante" "phase_edition" DEFAULT 'hors_saison' NOT NULL,
	"bandeau_secondaire" jsonb,
	"nb_finalistes_par_categorie" integer DEFAULT 10 NOT NULL,
	"poids_public" numeric(4, 3) DEFAULT '0.300' NOT NULL,
	"poids_jury" numeric(4, 3) DEFAULT '0.500' NOT NULL,
	"poids_ca" numeric(4, 3) DEFAULT '0.200' NOT NULL,
	"est_publiee" boolean DEFAULT false NOT NULL,
	"resultats_publies_le" timestamp with time zone,
	"cree_le" timestamp with time zone DEFAULT now() NOT NULL,
	"maj_le" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "editions_annee_unique" UNIQUE("annee"),
	CONSTRAINT "editions_slug_unique" UNIQUE("slug"),
	CONSTRAINT "editions_somme_poids" CHECK ("editions"."poids_public" + "editions"."poids_jury" + "editions"."poids_ca" = 1),
	CONSTRAINT "editions_annee_plausible" CHECK ("editions"."annee" between 2024 and 2100)
);
--> statement-breakpoint
CREATE TABLE "journal_audit" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"cree_le" timestamp with time zone DEFAULT now() NOT NULL,
	"acteur_type" "acteur_audit" NOT NULL,
	"acteur_id" text,
	"action" text NOT NULL,
	"cible_type" text,
	"cible_id" text,
	"details" jsonb,
	"ip_tronquee" "inet",
	"hash_precedent" text,
	"hash" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "jures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"edition_id" uuid NOT NULL,
	"nom" text NOT NULL,
	"fonction" text,
	"email" text NOT NULL,
	"telephone" text,
	"photo_url" text,
	"publie" boolean DEFAULT false NOT NULL,
	"categories_affectees" uuid[] DEFAULT '{}'::uuid[] NOT NULL,
	"token_invitation" text,
	"token_expire_le" timestamp with time zone,
	"derniere_connexion_le" timestamp with time zone,
	"notation_cloturee_le" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "medias" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contenu_id" uuid,
	"edition_id" uuid,
	"type" "type_media" NOT NULL,
	"url" text NOT NULL,
	"largeur" integer,
	"hauteur" integer,
	"alt" text,
	"legende" text,
	"credit" text,
	"poids_octets" integer
);
--> statement-breakpoint
CREATE TABLE "notes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"jure_id" uuid NOT NULL,
	"participation_id" uuid NOT NULL,
	"critere_id" uuid NOT NULL,
	"valeur" numeric(5, 2) NOT NULL,
	"commentaire" text,
	"etat" "etat_note" DEFAULT 'brouillon' NOT NULL,
	"validee_le" timestamp with time zone,
	"maj_le" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notes_jure_participation_critere" UNIQUE("jure_id","participation_id","critere_id")
);
--> statement-breakpoint
CREATE TABLE "otp_demandes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"telephone_hash" text NOT NULL,
	"participation_id" uuid NOT NULL,
	"categorie_id" uuid,
	"code_hash" text NOT NULL,
	"canal" "canal_otp" NOT NULL,
	"envoye_le" timestamp with time zone DEFAULT now() NOT NULL,
	"expire_le" timestamp with time zone NOT NULL,
	"tentatives" integer DEFAULT 0 NOT NULL,
	"valide_le" timestamp with time zone,
	"ip_tronquee" "inet",
	"empreinte_appareil" text,
	"cout_unitaire" numeric(10, 5),
	"fournisseur_ref" text
);
--> statement-breakpoint
CREATE TABLE "partenaires" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nom" text NOT NULL,
	"logo_url" text,
	"site_url" text,
	"type" "type_partenaire" NOT NULL,
	"description" text
);
--> statement-breakpoint
CREATE TABLE "partenaires_edition" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"edition_id" uuid NOT NULL,
	"partenaire_id" uuid NOT NULL,
	"niveau" text,
	"role_affiche" text,
	"ordre" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "partenaires_edition_unique" UNIQUE("edition_id","partenaire_id")
);
--> statement-breakpoint
CREATE TABLE "participations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"edition_id" uuid NOT NULL,
	"candidate_id" uuid NOT NULL,
	"zone_id" uuid,
	"categorie_id" uuid,
	"statut" "statut_participation" DEFAULT 'inscrite' NOT NULL,
	"niveau_etudes" text,
	"presentation" text,
	"fournisseur_video" "fournisseur_video" DEFAULT 'youtube',
	"video_ref" text,
	"video_vignette_url" text,
	"photo_url" text,
	"ca_competition_fcfa" bigint,
	"publiee_le" timestamp with time zone,
	"ordre_affichage" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "participations_edition_candidate" UNIQUE("edition_id","candidate_id")
);
--> statement-breakpoint
CREATE TABLE "phases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"edition_id" uuid NOT NULL,
	"code" "code_phase" NOT NULL,
	"nom" text NOT NULL,
	"description" text,
	"date_debut" date,
	"date_fin" date,
	"duree_affichee" text,
	"categories_concernees" text[],
	"est_active" boolean DEFAULT true NOT NULL,
	"ordre" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "phases_edition_code" UNIQUE("edition_id","code")
);
--> statement-breakpoint
CREATE TABLE "prix" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"edition_id" uuid NOT NULL,
	"nom" text NOT NULL,
	"montant_fcfa" bigint,
	"categorie_id" uuid,
	"mode_attribution" "mode_attribution" DEFAULT 'score_global' NOT NULL,
	"nb_laureates" integer DEFAULT 1 NOT NULL,
	"description" text,
	"ordre" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "regles_de_vote" (
	"edition_id" uuid PRIMARY KEY NOT NULL,
	"ouverture" timestamp with time zone,
	"fermeture" timestamp with time zone,
	"votes_par_periode" integer DEFAULT 1 NOT NULL,
	"periode" "periode_vote" DEFAULT 'jour' NOT NULL,
	"portee" "portee_vote" DEFAULT 'par_categorie' NOT NULL,
	"indicatifs_autorises" text[] NOT NULL,
	"exige_otp" boolean DEFAULT true NOT NULL,
	"canal_otp_primaire" "canal_otp" DEFAULT 'whatsapp' NOT NULL,
	"canal_otp_repli" "canal_otp" DEFAULT 'sms' NOT NULL,
	"duree_session_jours" integer DEFAULT 30 NOT NULL,
	"affichage_compteurs" "affichage_compteurs" DEFAULT 'masques' NOT NULL,
	"plafond_votes_par_ip_jour" integer DEFAULT 40 NOT NULL,
	"plafond_otp_par_ip_heure" integer DEFAULT 5 NOT NULL,
	"validite_code_secondes" integer DEFAULT 300 NOT NULL,
	"tentatives_code_max" integer DEFAULT 3 NOT NULL,
	"reglement_version" text,
	"reglement_url" text,
	CONSTRAINT "regles_fenetre_ordonnee" CHECK ("regles_de_vote"."fermeture" is null or "regles_de_vote"."ouverture" < "regles_de_vote"."fermeture"),
	CONSTRAINT "regles_votes_par_periode" CHECK ("regles_de_vote"."votes_par_periode" >= 1)
);
--> statement-breakpoint
CREATE TABLE "resultats" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"edition_id" uuid NOT NULL,
	"prix_id" uuid NOT NULL,
	"participation_id" uuid NOT NULL,
	"rang" integer DEFAULT 1 NOT NULL,
	"score_public" numeric(6, 5),
	"score_jury" numeric(6, 5),
	"score_ca" numeric(6, 5),
	"score_final" numeric(6, 5),
	"votes_comptes" integer,
	"note_moyenne" numeric(6, 3),
	"ca_retenu" bigint,
	"calcule_le" timestamp with time zone DEFAULT now() NOT NULL,
	"publie_le" timestamp with time zone,
	"calcule_par" uuid,
	"hash_journal_a_la_cloture" text,
	CONSTRAINT "resultats_prix_rang" UNIQUE("prix_id","rang")
);
--> statement-breakpoint
CREATE TABLE "utilisateurs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nom" text NOT NULL,
	"email" text NOT NULL,
	"role" "role_utilisateur" NOT NULL,
	"mot_de_passe_hash" text NOT NULL,
	"deux_facteurs_actif" boolean DEFAULT false NOT NULL,
	"deux_facteurs_secret" text,
	"derniere_connexion_le" timestamp with time zone,
	"desactive_le" timestamp with time zone,
	CONSTRAINT "utilisateurs_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "votants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"telephone_hash" text NOT NULL,
	"telephone_4" text,
	"indicatif_pays" text,
	"premiere_verif_le" timestamp with time zone DEFAULT now() NOT NULL,
	"derniere_verif_le" timestamp with time zone DEFAULT now() NOT NULL,
	"nb_votes_total" integer DEFAULT 0 NOT NULL,
	"est_bloque" boolean DEFAULT false NOT NULL,
	"motif_blocage" text,
	CONSTRAINT "votants_telephone_hash_unique" UNIQUE("telephone_hash")
);
--> statement-breakpoint
CREATE TABLE "votes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"edition_id" uuid NOT NULL,
	"participation_id" uuid NOT NULL,
	"categorie_id" uuid NOT NULL,
	"votant_id" uuid NOT NULL,
	"jour_vote" date NOT NULL,
	"cree_le" timestamp with time zone DEFAULT now() NOT NULL,
	"canal_source" text,
	"source_candidate_id" uuid,
	"ip_tronquee" "inet",
	"pays" text,
	"empreinte_appareil" text,
	"etat" "etat_vote" DEFAULT 'valide' NOT NULL,
	"invalide_le" timestamp with time zone,
	"invalide_par" uuid,
	"motif_invalidation" text,
	CONSTRAINT "votes_invalidation_motivee" CHECK ("votes"."etat" = 'valide' or "votes"."motif_invalidation" is not null)
);
--> statement-breakpoint
CREATE TABLE "zones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"edition_id" uuid NOT NULL,
	"nom" text NOT NULL,
	"slug" text NOT NULL,
	"ordre" integer DEFAULT 0 NOT NULL,
	"nb_qualifiees" integer,
	"nb_prospection" integer,
	CONSTRAINT "zones_edition_slug" UNIQUE("edition_id","slug")
);
--> statement-breakpoint
ALTER TABLE "anomalies" ADD CONSTRAINT "anomalies_edition_id_editions_id_fk" FOREIGN KEY ("edition_id") REFERENCES "public"."editions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "anomalies" ADD CONSTRAINT "anomalies_participation_id_participations_id_fk" FOREIGN KEY ("participation_id") REFERENCES "public"."participations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_edition_id_editions_id_fk" FOREIGN KEY ("edition_id") REFERENCES "public"."editions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compteurs_votes" ADD CONSTRAINT "compteurs_votes_participation_id_participations_id_fk" FOREIGN KEY ("participation_id") REFERENCES "public"."participations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consentements" ADD CONSTRAINT "consentements_participation_id_participations_id_fk" FOREIGN KEY ("participation_id") REFERENCES "public"."participations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contenus" ADD CONSTRAINT "contenus_edition_id_editions_id_fk" FOREIGN KEY ("edition_id") REFERENCES "public"."editions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "criteres_jury" ADD CONSTRAINT "criteres_jury_edition_id_editions_id_fk" FOREIGN KEY ("edition_id") REFERENCES "public"."editions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jures" ADD CONSTRAINT "jures_edition_id_editions_id_fk" FOREIGN KEY ("edition_id") REFERENCES "public"."editions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medias" ADD CONSTRAINT "medias_contenu_id_contenus_id_fk" FOREIGN KEY ("contenu_id") REFERENCES "public"."contenus"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medias" ADD CONSTRAINT "medias_edition_id_editions_id_fk" FOREIGN KEY ("edition_id") REFERENCES "public"."editions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notes" ADD CONSTRAINT "notes_jure_id_jures_id_fk" FOREIGN KEY ("jure_id") REFERENCES "public"."jures"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notes" ADD CONSTRAINT "notes_participation_id_participations_id_fk" FOREIGN KEY ("participation_id") REFERENCES "public"."participations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notes" ADD CONSTRAINT "notes_critere_id_criteres_jury_id_fk" FOREIGN KEY ("critere_id") REFERENCES "public"."criteres_jury"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "otp_demandes" ADD CONSTRAINT "otp_demandes_participation_id_participations_id_fk" FOREIGN KEY ("participation_id") REFERENCES "public"."participations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "otp_demandes" ADD CONSTRAINT "otp_demandes_categorie_id_categories_id_fk" FOREIGN KEY ("categorie_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partenaires_edition" ADD CONSTRAINT "partenaires_edition_edition_id_editions_id_fk" FOREIGN KEY ("edition_id") REFERENCES "public"."editions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partenaires_edition" ADD CONSTRAINT "partenaires_edition_partenaire_id_partenaires_id_fk" FOREIGN KEY ("partenaire_id") REFERENCES "public"."partenaires"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "participations" ADD CONSTRAINT "participations_edition_id_editions_id_fk" FOREIGN KEY ("edition_id") REFERENCES "public"."editions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "participations" ADD CONSTRAINT "participations_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."candidates"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "participations" ADD CONSTRAINT "participations_zone_id_zones_id_fk" FOREIGN KEY ("zone_id") REFERENCES "public"."zones"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "participations" ADD CONSTRAINT "participations_categorie_id_categories_id_fk" FOREIGN KEY ("categorie_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "phases" ADD CONSTRAINT "phases_edition_id_editions_id_fk" FOREIGN KEY ("edition_id") REFERENCES "public"."editions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prix" ADD CONSTRAINT "prix_edition_id_editions_id_fk" FOREIGN KEY ("edition_id") REFERENCES "public"."editions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prix" ADD CONSTRAINT "prix_categorie_id_categories_id_fk" FOREIGN KEY ("categorie_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "regles_de_vote" ADD CONSTRAINT "regles_de_vote_edition_id_editions_id_fk" FOREIGN KEY ("edition_id") REFERENCES "public"."editions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resultats" ADD CONSTRAINT "resultats_edition_id_editions_id_fk" FOREIGN KEY ("edition_id") REFERENCES "public"."editions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resultats" ADD CONSTRAINT "resultats_prix_id_prix_id_fk" FOREIGN KEY ("prix_id") REFERENCES "public"."prix"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resultats" ADD CONSTRAINT "resultats_participation_id_participations_id_fk" FOREIGN KEY ("participation_id") REFERENCES "public"."participations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "votes" ADD CONSTRAINT "votes_edition_id_editions_id_fk" FOREIGN KEY ("edition_id") REFERENCES "public"."editions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "votes" ADD CONSTRAINT "votes_participation_id_participations_id_fk" FOREIGN KEY ("participation_id") REFERENCES "public"."participations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "votes" ADD CONSTRAINT "votes_categorie_id_categories_id_fk" FOREIGN KEY ("categorie_id") REFERENCES "public"."categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "votes" ADD CONSTRAINT "votes_votant_id_votants_id_fk" FOREIGN KEY ("votant_id") REFERENCES "public"."votants"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "votes" ADD CONSTRAINT "votes_source_candidate_id_candidates_id_fk" FOREIGN KEY ("source_candidate_id") REFERENCES "public"."candidates"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "zones" ADD CONSTRAINT "zones_edition_id_editions_id_fk" FOREIGN KEY ("edition_id") REFERENCES "public"."editions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "anomalies_edition_detectee" ON "anomalies" USING btree ("edition_id","detectee_le");--> statement-breakpoint
CREATE INDEX "demandes_type_etat" ON "demandes" USING btree ("type","etat");--> statement-breakpoint
CREATE INDEX "journal_action_cree" ON "journal_audit" USING btree ("action","cree_le");--> statement-breakpoint
CREATE INDEX "notes_participation_etat" ON "notes" USING btree ("participation_id","etat");--> statement-breakpoint
CREATE INDEX "otp_telephone_envoye" ON "otp_demandes" USING btree ("telephone_hash","envoye_le");--> statement-breakpoint
CREATE INDEX "otp_expire" ON "otp_demandes" USING btree ("expire_le");--> statement-breakpoint
CREATE INDEX "participations_edition_statut" ON "participations" USING btree ("edition_id","statut");--> statement-breakpoint
CREATE INDEX "participations_edition_categorie" ON "participations" USING btree ("edition_id","categorie_id");--> statement-breakpoint
CREATE INDEX "participations_edition_zone" ON "participations" USING btree ("edition_id","zone_id");--> statement-breakpoint
CREATE UNIQUE INDEX "votes_unicite" ON "votes" USING btree ("edition_id","votant_id","categorie_id","jour_vote") WHERE "votes"."etat" = 'valide';--> statement-breakpoint
CREATE INDEX "votes_participation_etat" ON "votes" USING btree ("participation_id","etat");--> statement-breakpoint
CREATE INDEX "votes_edition_cree" ON "votes" USING btree ("edition_id","cree_le");--> statement-breakpoint
CREATE INDEX "votes_ip_cree" ON "votes" USING btree ("ip_tronquee","cree_le");