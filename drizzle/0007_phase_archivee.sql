-- Phase `archivee` : l'archivage devient une clôture définitive, l'édition
-- restant consultable dans le palmarès.
--
-- On recrée le type au lieu d'un `ALTER TYPE ... ADD VALUE`. Drizzle applique
-- toute la chaîne de migrations dans **une seule transaction**, et PostgreSQL
-- refuse qu'une valeur d'enum ajoutée par `ADD VALUE` soit *utilisée* dans la
-- transaction qui l'ajoute — ce que fait la migration 0008 juste après. Une
-- recréation n'a pas cette limite.
--
-- La première écriture de cette migration insérait directement dans `pg_enum` :
-- cela exigeait le superutilisateur, et ne faisait rien du tout quand le type
-- n'existait pas encore. `archivee` n'est arrivée en base que par la recréation
-- de 0008, et `pnpm db:reset` ne pouvait pas rejouer la chaîne.

ALTER TYPE phase_edition RENAME TO phase_edition_sans_archivee;

CREATE TYPE phase_edition AS ENUM (
  'hors_saison',
  'inscriptions_ouvertes',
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
  ALTER COLUMN phase_courante SET DEFAULT 'hors_saison';

DROP TYPE phase_edition_sans_archivee;
