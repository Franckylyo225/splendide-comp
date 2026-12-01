-- Suppression des phases `hors_saison` et `inscriptions_ouvertes` : le site n'a
-- plus « deux visages ». Le cycle de vie se réduit à
-- competition_en_cours → votes_ouverts → votes_clos → resultats → archivee.
--
-- PostgreSQL ne sait pas retirer une valeur d'enum : on recrée le type. La
-- conversion des lignes existantes se fait dans la clause `USING`, et non par
-- des `UPDATE` préalables : les anciennes valeurs doivent encore exister au
-- moment où on les lit, et les nouvelles ne sont utilisables qu'une fois le
-- nouveau type en place.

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
    USING (
      CASE
        -- Une édition hors saison dont les résultats sont publiés est, de fait,
        -- une édition archivée.
        WHEN phase_courante::text = 'hors_saison' AND resultats_publies_le IS NOT NULL
          THEN 'archivee'
        WHEN phase_courante::text IN ('hors_saison', 'inscriptions_ouvertes')
          THEN 'competition_en_cours'
        ELSE phase_courante::text
      END
    )::phase_edition,
  ALTER COLUMN phase_courante SET DEFAULT 'competition_en_cours';

DROP TYPE phase_edition_ancien;

-- Les textes de bandeau des phases disparues n'ont plus de phase à habiller.
DELETE FROM contenus
  WHERE type = 'texte_phase'
    AND slug IN ('hors_saison', 'inscriptions_ouvertes');
