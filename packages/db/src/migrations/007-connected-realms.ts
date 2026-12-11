export const connectedRealmsMigration = `
CREATE TABLE IF NOT EXISTS realm_connections (
  user_id uuid NOT NULL REFERENCES users(id),
  provider text NOT NULL,
  revision uuid NOT NULL DEFAULT gen_random_uuid(),
  status text NOT NULL,
  operation_until timestamptz,
  credentials text,
  account_name text,
  account_id text,
  last_sync timestamptz,
  PRIMARY KEY (user_id, provider)
);
ALTER TABLE realm_connections ADD COLUMN IF NOT EXISTS operation_until timestamptz;

CREATE TABLE IF NOT EXISTS realm_oauth_flows (
  user_id uuid NOT NULL REFERENCES users(id),
  provider text NOT NULL,
  revision uuid NOT NULL,
  state_digest text NOT NULL UNIQUE,
  browser_digest text NOT NULL,
  verifier text NOT NULL,
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (user_id, provider)
);

CREATE TABLE IF NOT EXISTS realm_snapshots (
  user_id uuid NOT NULL REFERENCES users(id),
  provider text NOT NULL,
  account_id text NOT NULL,
  captured_on date NOT NULL,
  payload jsonb NOT NULL,
  PRIMARY KEY (user_id, provider, account_id, captured_on)
);
`;
