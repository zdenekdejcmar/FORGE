export const questTypesMigration = `
DO $quest_types$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conrelid = 'quests'::regclass AND conname = 'forge_quest_type_check'
  ) THEN
    ALTER TABLE quests ADD CONSTRAINT forge_quest_type_check CHECK (
      type IN ('DAILY','WEEKLY','SIDE','MAIN','BOSS','MAINTENANCE','RECOVERY','EXPLORATION',
        'CAMPAIGN','TRAINING','CREATIVE','HABIT','MILESTONE')
    );
    ALTER TABLE quests DROP CONSTRAINT IF EXISTS quests_type_check;
  END IF;
END;
$quest_types$;
`;
