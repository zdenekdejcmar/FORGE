export const realmsMigration = `
CREATE TABLE IF NOT EXISTS realm_entries (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id),
  realm text NOT NULL CHECK (realm IN ('mystic', 'warrior', 'developer', 'rockstar', 'sovereign', 'discipline')),
  kind text NOT NULL,
  title text NOT NULL,
  entry_date date NOT NULL,
  "values" jsonb NOT NULL,
  CHECK (jsonb_typeof("values") = 'object')
);

CREATE INDEX IF NOT EXISTS realm_entries_owner_realm_date
  ON realm_entries(user_id, realm, entry_date DESC, id);
`;
