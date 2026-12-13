export const personalAchievementsMigration = `
CREATE TABLE IF NOT EXISTS personal_achievements (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id),
  title text NOT NULL,
  description text NOT NULL,
  category text NOT NULL CHECK (category IN ('warrior','mystic','developer','rockstar','sovereign','discipline','personal')),
  rarity text NOT NULL CHECK (rarity IN ('common','rare','epic','legendary')),
  source text NOT NULL CHECK (source IN ('manual','quests','bosses','records')),
  goal integer NOT NULL CHECK (goal BETWEEN 1 AND 10000 AND (source <> 'manual' OR goal = 1)),
  earned_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS personal_achievements_owner_idx ON personal_achievements(user_id, created_at);
`;
