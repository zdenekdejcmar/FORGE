export const livingWorldMigration = `
CREATE TABLE IF NOT EXISTS daily_hunt_sections (
  user_id uuid NOT NULL REFERENCES users(id),
  day date NOT NULL,
  section text NOT NULL CHECK (section IN ('morning','evening','raid')),
  time_zone text NOT NULL,
  body jsonb NOT NULL,
  revision integer NOT NULL CHECK (revision > 0),
  PRIMARY KEY (user_id, day, section)
);

CREATE TABLE IF NOT EXISTS personal_worlds (
  user_id uuid PRIMARY KEY REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS personal_world_arenas (
  user_id uuid NOT NULL REFERENCES personal_worlds(user_id),
  realm text NOT NULL,
  arena_id uuid REFERENCES arenas(id) ON DELETE SET NULL,
  PRIMARY KEY (user_id, realm)
);

CREATE TABLE IF NOT EXISTS personal_templates (
  user_id uuid NOT NULL REFERENCES users(id),
  catalog_key text NOT NULL,
  arena_id uuid REFERENCES arenas(id) ON DELETE SET NULL,
  realm text NOT NULL,
  title text NOT NULL,
  note text NOT NULL DEFAULT '',
  kind text NOT NULL CHECK (kind IN ('quest','project','routine')),
  archived boolean NOT NULL DEFAULT false,
  PRIMARY KEY (user_id, catalog_key)
);
`;
