export const talentsMigration = `
CREATE TABLE IF NOT EXISTS talent_definitions (
  user_id uuid NOT NULL REFERENCES users(id),
  id uuid NOT NULL,
  name text NOT NULL,
  branch text NOT NULL,
  PRIMARY KEY (user_id, id)
);

CREATE TABLE IF NOT EXISTS talent_evidence (
  user_id uuid NOT NULL REFERENCES users(id),
  id uuid NOT NULL,
  talent_id text NOT NULL,
  quest_id uuid REFERENCES quests(id),
  summary text NOT NULL,
  occurred_on date NOT NULL,
  PRIMARY KEY (user_id, id),
  UNIQUE (user_id, talent_id, quest_id)
);
`;
