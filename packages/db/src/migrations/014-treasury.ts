export const treasuryMigration = `
CREATE TABLE IF NOT EXISTS treasury_entries (
  user_id uuid NOT NULL REFERENCES users(id),
  id uuid NOT NULL,
  data jsonb,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, id)
);
`;
