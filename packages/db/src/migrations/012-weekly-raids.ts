export const weeklyRaidMigration = `
CREATE TABLE IF NOT EXISTS weekly_raid_runs (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id),
  title text NOT NULL,
  week date NOT NULL,
  phases jsonb NOT NULL,
  completed jsonb NOT NULL DEFAULT '{}',
  state text NOT NULL DEFAULT 'active' CHECK (state IN ('active', 'completed', 'abandoned')),
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  finished_at timestamptz,
  archived_at timestamptz,
  CHECK (extract(isodow FROM week) = 1),
  CHECK ((state = 'active') = (finished_at IS NULL))
);
CREATE INDEX IF NOT EXISTS idx_weekly_raid_runs_owner_week ON weekly_raid_runs(user_id, week DESC, id);
`;
