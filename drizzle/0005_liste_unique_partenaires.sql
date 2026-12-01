-- Une seule liste de partenaires : l'ordre et le rôle affiché passent sur le
-- partenaire lui-même, et la table de rattachement par édition disparaît.
ALTER TABLE "partenaires" ADD COLUMN "role_affiche" text;--> statement-breakpoint
ALTER TABLE "partenaires" ADD COLUMN "ordre" integer DEFAULT 0 NOT NULL;--> statement-breakpoint

-- Reprise des données : on garde le rôle et l'ordre de l'édition la plus
-- récente où chaque partenaire figurait, pour ne rien perdre de ce qui était
-- déjà saisi. DISTINCT ON prend la première ligne par partenaire selon le tri.
UPDATE "partenaires" p SET
  role_affiche = src.role_affiche,
  ordre = src.ordre
FROM (
  SELECT DISTINCT ON (pe.partenaire_id)
    pe.partenaire_id, pe.role_affiche, pe.ordre
  FROM "partenaires_edition" pe
  JOIN "editions" e ON e.id = pe.edition_id
  ORDER BY pe.partenaire_id, e.annee DESC
) src
WHERE p.id = src.partenaire_id;--> statement-breakpoint

DROP TABLE "partenaires_edition" CASCADE;
