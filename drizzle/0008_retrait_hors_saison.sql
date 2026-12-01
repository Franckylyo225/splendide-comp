-- Suppression des phases `hors_saison` et `inscriptions_ouvertes`.
-- PostgreSQL ne permet pas de retirer une valeur d'enum : on recrée le type.

-- 1. Convertir les lignes existantes qui utilisent les anciennes phases.
UPDATE editions SET phase_courante = 'archivee'
  WHERE phase_courante = 'hors_saison'
    AND resultats_publies_le IS NOT NULL;

UPDATE editions SET phase_courante = 'competition_en_cours'
  WHERE phase_courante IN ('hors_saison', 'inscriptions_ouvertes');

-- 2. Recréer l'enum sans les valeurs supprimées.
ALTER TYPE phase_edition RENAME TO phase_edition_ancien;

CREATE TYPE phase_edition AS ENUM (
  'competition_en_cours',
  'votes_ouverts',
  'votes_clos',
  'resultats',
  'archivee'
);

ALTER TABLE editions
  ALTER COLUMN phase_courante DROP DEFAULT,
  ALTER COLUMN phase_courante TYPE phase_edition
    USING phase_courante::text::phase_edition,
  ALTER COLUMN phase_courante SET DEFAULT 'competition_en_cours';

DROP TYPE phase_edition_ancien;

-- 3. Nettoyer les textes de bandeau orphelins.
DELETE FROM contenus
  WHERE type = 'texte_phase'
    AND slug IN ('hors_saison', 'inscriptions_ouvertes');
