export const livingKingdomMigration = `
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'character_equipment'::regclass
      AND conname = 'character_equipment_kingdom_slot_check'
  ) THEN
    ALTER TABLE character_equipment
      ADD CONSTRAINT character_equipment_kingdom_slot_check
      CHECK (slot IN ('title', 'frame', 'emblem', 'companion'));
    ALTER TABLE character_equipment DROP CONSTRAINT IF EXISTS character_equipment_slot_check;
  END IF;
END $$;
`;
