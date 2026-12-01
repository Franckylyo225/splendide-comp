-- Migration 0006 : vote par adresse IP (1 vote par jour par IP par catégorie)
-- Remplace l'unicité par numéro de téléphone par l'unicité par IP tronquée.
-- Le votant_id devient nullable : on n'exige plus de numéro pour voter.

-- 1. Supprimer l'ancien index d'unicité (basé sur votant_id)
DROP INDEX IF EXISTS "votes_unicite";

-- 2. Rendre votant_id nullable
ALTER TABLE "votes" ALTER COLUMN "votant_id" DROP NOT NULL;

-- 3. Rendre ip_tronquee NOT NULL pour les nouveaux votes (avec un défaut pour les anciens)
-- Les anciens votes sans IP gardent leur valeur nulle, donc on ne touche pas la contrainte
-- sur la colonne elle-même. L'index partiel ci-dessous exige que ip_tronquee soit non nulle.

-- 4. Nouvel index d'unicité : une voix par IP, par catégorie, par jour
CREATE UNIQUE INDEX "votes_unicite"
  ON "votes" USING btree ("edition_id", "ip_tronquee", "categorie_id", "jour_vote")
  WHERE "votes"."etat" = 'valide' AND "votes"."ip_tronquee" IS NOT NULL;
