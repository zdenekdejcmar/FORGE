export const realmHistoryMigration = `
ALTER TABLE realm_entries
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS created_at timestamptz;

DO $realm_history$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'realm_entries'
      AND column_name = 'created_at' AND column_default IS NULL
  ) THEN
    ALTER TABLE realm_entries ALTER COLUMN created_at SET DEFAULT now();
  END IF;
END;
$realm_history$;
`;
