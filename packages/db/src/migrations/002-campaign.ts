export const campaignMigration = `
CREATE TABLE IF NOT EXISTS campaign_settings (
  user_id uuid PRIMARY KEY REFERENCES users(id),
  preferences jsonb NOT NULL
);

ALTER TABLE daily_checkins
  ADD COLUMN IF NOT EXISTS quest_id uuid REFERENCES quests(id),
  ADD COLUMN IF NOT EXISTS energy integer,
  ADD COLUMN IF NOT EXISTS reflection text,
  ADD COLUMN IF NOT EXISTS archetype text;

ALTER TABLE fair_enemies
  ADD COLUMN IF NOT EXISTS quest_id uuid REFERENCES quests(id),
  ADD COLUMN IF NOT EXISTS action text;
`;
