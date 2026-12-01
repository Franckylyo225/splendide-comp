-- ALTER TYPE ADD VALUE ne fonctionne pas dans une transaction.
-- On insère directement dans pg_enum si la valeur n'existe pas.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum
    WHERE enumlabel = 'archivee'
      AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'phase_edition')
  ) THEN
    INSERT INTO pg_enum (enumtypid, enumsortorder, enumlabel)
    SELECT t.oid,
           (SELECT MAX(enumsortorder) + 1 FROM pg_enum WHERE enumtypid = t.oid),
           'archivee'
    FROM pg_type t
    WHERE t.typname = 'phase_edition';
  END IF;
END
$$;
