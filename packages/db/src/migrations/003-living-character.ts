export const livingCharacterMigration = `
CREATE TABLE IF NOT EXISTS warrior_performances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id),
  lift text NOT NULL CHECK (lift IN ('bench', 'squat', 'deadlift')),
  grams integer NOT NULL CHECK (grams BETWEEN 1 AND 1000000),
  performed_on date,
  baseline boolean NOT NULL DEFAULT false,
  CHECK (baseline OR performed_on IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS warrior_performances_owner_lift
  ON warrior_performances(user_id, lift, grams DESC);
CREATE UNIQUE INDEX IF NOT EXISTS warrior_performances_baseline
  ON warrior_performances(user_id, lift) WHERE baseline;

CREATE TABLE IF NOT EXISTS warrior_records (
  performance_id uuid PRIMARY KEY REFERENCES warrior_performances(id),
  user_id uuid NOT NULL REFERENCES users(id),
  lift text NOT NULL CHECK (lift IN ('bench', 'squat', 'deadlift')),
  grams integer NOT NULL CHECK (grams BETWEEN 1 AND 1000000),
  performed_on date NOT NULL,
  awarded_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS warrior_records_owner
  ON warrior_records(user_id, awarded_at DESC);

CREATE TABLE IF NOT EXISTS mystic_periods (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id),
  started_at timestamptz NOT NULL,
  ended_at timestamptz,
  CHECK (ended_at IS NULL OR ended_at >= started_at)
);

CREATE INDEX IF NOT EXISTS mystic_periods_owner
  ON mystic_periods(user_id, ended_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS mystic_periods_active
  ON mystic_periods(user_id) WHERE ended_at IS NULL;

CREATE TABLE IF NOT EXISTS mystic_milestones (
  user_id uuid NOT NULL REFERENCES users(id),
  days integer NOT NULL CHECK (days IN (7, 21, 40, 90, 180, 365)),
  reached_at timestamptz NOT NULL,
  PRIMARY KEY (user_id, days)
);
`;
