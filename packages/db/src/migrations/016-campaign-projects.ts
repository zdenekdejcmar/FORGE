export const campaignProjectsMigration = `
CREATE TABLE IF NOT EXISTS campaign_projects (
  user_id uuid NOT NULL REFERENCES users(id),
  id uuid NOT NULL,
  plan jsonb NOT NULL,
  confirmed jsonb NOT NULL DEFAULT '{}'::jsonb,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, id)
);
`;
