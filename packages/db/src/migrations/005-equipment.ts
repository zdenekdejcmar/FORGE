export const equipmentMigration = `
CREATE TABLE IF NOT EXISTS character_equipment (
  user_id uuid NOT NULL REFERENCES users(id),
  slot text NOT NULL CHECK (slot IN ('title', 'frame', 'emblem')),
  item_id text NOT NULL,
  PRIMARY KEY (user_id, slot)
);
`;
