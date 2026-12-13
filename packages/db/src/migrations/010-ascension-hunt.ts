export const ascensionHuntMigration = `
ALTER TABLE daily_hunt_sections ADD COLUMN IF NOT EXISTS saved_at timestamptz;
`;
