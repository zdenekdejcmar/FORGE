export const ascensionIdentityMigration = `
ALTER TABLE characters
  ADD COLUMN IF NOT EXISTS faction text,
  ADD COLUMN IF NOT EXISTS motto text,
  ADD COLUMN IF NOT EXISTS banner_url text,
  ADD COLUMN IF NOT EXISTS natal_symbol text,
  ADD COLUMN IF NOT EXISTS seasonal_symbol text;

CREATE TABLE IF NOT EXISTS character_eras (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id),
  name text NOT NULL,
  starts_on date,
  ends_on date,
  motto text,
  reflection text,
  CHECK (ends_on IS NULL OR starts_on IS NULL OR ends_on >= starts_on)
);
CREATE UNIQUE INDEX IF NOT EXISTS character_eras_active ON character_eras(user_id) WHERE ends_on IS NULL;

ALTER TABLE mystic_periods
  ADD COLUMN IF NOT EXISTS time_zone text,
  ADD COLUMN IF NOT EXISTS era_label text;
`;