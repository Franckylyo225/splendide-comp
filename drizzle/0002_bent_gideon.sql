CREATE TABLE "notations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"jure_id" uuid NOT NULL,
	"participation_id" uuid NOT NULL,
	"commentaire_global" text,
	"video_position_secondes" integer,
	"maj_le" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notations_jure_participation" UNIQUE("jure_id","participation_id")
);
--> statement-breakpoint
ALTER TABLE "notations" ADD CONSTRAINT "notations_jure_id_jures_id_fk" FOREIGN KEY ("jure_id") REFERENCES "public"."jures"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notations" ADD CONSTRAINT "notations_participation_id_participations_id_fk" FOREIGN KEY ("participation_id") REFERENCES "public"."participations"("id") ON DELETE cascade ON UPDATE no action;