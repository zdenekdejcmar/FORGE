export const huntEncountersMigration = `
CREATE TABLE IF NOT EXISTS hunt_encounters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id),
  day date NOT NULL,
  slot text NOT NULL CHECK (slot IN ('main', 'side1', 'side2')),
  target jsonb NOT NULL,
  stages jsonb NOT NULL,
  completed_steps jsonb NOT NULL DEFAULT '[]',
  defeated_at timestamptz,
  awarded_xp integer NOT NULL DEFAULT 0 CHECK (awarded_xp >= 0),
  UNIQUE (user_id, day, slot)
);

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'xp_transactions'::regclass
      AND conname = 'xp_transactions_source_type_check'
      AND position('HUNT_BOSS' IN pg_get_constraintdef(oid)) > 0
  ) THEN
    ALTER TABLE xp_transactions DROP CONSTRAINT IF EXISTS xp_transactions_source_type_check;
    ALTER TABLE xp_transactions ADD CONSTRAINT xp_transactions_source_type_check
      CHECK (source_type IN ('QUEST_COMPLETION','ATTRIBUTE','DAILY_CHECKIN','REBIRTH','MOMENTUM','FAIR_ENEMY','RECOVERY','HUNT_BOSS'));
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_xp_transactions_hunt_boss_unique
  ON xp_transactions(source_type, source_id) WHERE source_type = 'HUNT_BOSS';
`;
