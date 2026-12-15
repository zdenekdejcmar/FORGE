import { pgTable, uuid, text, jsonb, timestamp, integer, boolean, primaryKey, date, unique } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const dailyHuntSections = pgTable('daily_hunt_sections', {
  userId: uuid('user_id').notNull().references(() => users.id),
  day: date('day').notNull(),
  section: text('section', { enum: ['morning','evening','raid'] }).notNull(),
  timeZone: text('time_zone').notNull(),
  body: jsonb('body').notNull(),
  revision: integer('revision').notNull(),
  savedAt: timestamp('saved_at', { withTimezone: true }),
}, (table) => ({ pk: primaryKey({ columns: [table.userId, table.day, table.section] }) }));

export const huntEncounters = pgTable('hunt_encounters', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id),
  day: date('day').notNull(),
  slot: text('slot', { enum:['main','side1','side2'] }).notNull(),
  target: jsonb('target').notNull(),
  stages: jsonb('stages').notNull(),
  completedSteps: jsonb('completed_steps').notNull(),
  defeatedAt: timestamp('defeated_at', { withTimezone:true }),
  awardedXp: integer('awarded_xp').notNull().default(0),
}, (table) => ({ ownerDaySlot: unique().on(table.userId, table.day, table.slot) }));

export const personalWorlds = pgTable('personal_worlds', {
  userId: uuid('user_id').primaryKey().references(() => users.id),
});

export const personalWorldArenas = pgTable('personal_world_arenas', {
  userId: uuid('user_id').notNull().references(() => personalWorlds.userId),
  realm: text('realm').notNull(),
  arenaId: uuid('arena_id').references(() => arenas.id, { onDelete:'set null' }),
}, (table) => ({pk:primaryKey({columns:[table.userId,table.realm]})}));

export const personalTemplates = pgTable('personal_templates', {
  userId: uuid('user_id').notNull().references(() => users.id),
  key: text('catalog_key').notNull(),
  arenaId: uuid('arena_id').references(() => arenas.id, { onDelete: 'set null' }),
  realm: text('realm').notNull(),
  title: text('title').notNull(),
  note: text('note').notNull().default(''),
  kind: text('kind', { enum: ['quest','project','routine'] }).notNull(),
  archived: boolean('archived').notNull().default(false),
}, (table) => ({ pk: primaryKey({ columns: [table.userId, table.key] }) }));

export const realmConnections = pgTable('realm_connections', {
  userId: uuid('user_id').notNull().references(() => users.id),
  provider: text('provider').notNull(),
  revision: uuid('revision').notNull().defaultRandom(),
  status: text('status').notNull(),
  operationUntil: timestamp('operation_until', { withTimezone: true }),
  credentials: text('credentials'),
  accountName: text('account_name'),
  accountId: text('account_id'),
  lastSync: timestamp('last_sync', { withTimezone: true }),
  lastSyncAttempt: timestamp('last_sync_attempt', { withTimezone: true }),
}, (table) => ({ pk: primaryKey({ columns: [table.userId, table.provider] }) }));

export const realmOauthFlows = pgTable('realm_oauth_flows', {
  userId: uuid('user_id').notNull().references(() => users.id),
  provider: text('provider').notNull(),
  revision: uuid('revision').notNull(),
  stateDigest: text('state_digest').notNull().unique(),
  browserDigest: text('browser_digest').notNull(),
  verifier: text('verifier').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
}, (table) => ({ pk: primaryKey({ columns: [table.userId, table.provider] }) }));

export const realmSnapshots = pgTable('realm_snapshots', {
  userId: uuid('user_id').notNull().references(() => users.id),
  provider: text('provider').notNull(),
  accountId: text('account_id').notNull(),
  day: date('captured_on').notNull(),
  payload: jsonb('payload').notNull(),
}, (table) => ({ pk: primaryKey({ columns: [table.userId, table.provider, table.accountId, table.day] }) }));

export const campaignSettings = pgTable('campaign_settings', {
  userId: uuid('user_id').primaryKey().references(() => users.id),
  preferences: jsonb('preferences').notNull(),
});

export const campaignProjects = pgTable('campaign_projects', {
  userId: uuid('user_id').notNull().references(() => users.id),
  id: uuid('id').notNull(),
  plan: jsonb('plan').notNull(),
  confirmed: jsonb('confirmed').$type<Record<number, { evidence: string; confirmedAt: string }>>().notNull().default({}),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({ ownerProject: primaryKey({ columns: [table.userId, table.id] }) }));

export const warriorPerformances = pgTable('warrior_performances', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id),
  lift: text('lift').notNull(),
  grams: integer('grams').notNull(),
  performedOn: date('performed_on'),
  baseline: boolean('baseline').notNull().default(false),
});

export const warriorRecords = pgTable('warrior_records', {
  performanceId: uuid('performance_id').primaryKey().references(() => warriorPerformances.id),
  userId: uuid('user_id').notNull().references(() => users.id),
  lift: text('lift').notNull(),
  grams: integer('grams').notNull(),
  performedOn: date('performed_on').notNull(),
  awardedAt: timestamp('awarded_at', { withTimezone: true }).notNull().defaultNow(),
});

export const mysticPeriods = pgTable('mystic_periods', {
  id: uuid('id').primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
  endedAt: timestamp('ended_at', { withTimezone: true }),
  timeZone: text('time_zone'),
  eraLabel: text('era_label'),
});

export const mysticAchievements = pgTable('mystic_milestones', {
  userId: uuid('user_id').notNull().references(() => users.id),
  days: integer('days').notNull(),
  reachedAt: timestamp('reached_at', { withTimezone: true }).notNull(),
}, (table) => ({
  ownerMilestone: primaryKey({ columns: [table.userId, table.days] }),
}));

export const realmEntries = pgTable('realm_entries', {
  id: uuid('id').primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id),
  realm: text('realm').notNull(),
  kind: text('kind').notNull(),
  title: text('title').notNull(),
  entryDate: date('entry_date').notNull(),
  values: jsonb('values').$type<Record<string, string | number>>().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
});

export const treasuryEntries = pgTable('treasury_entries', {
  userId: uuid('user_id').notNull().references(() => users.id),
  id: uuid('id').notNull(),
  data: jsonb('data').$type<Record<string, unknown>>(),
  revision: integer('revision').notNull().default(1),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({ pk: primaryKey({ columns: [table.userId, table.id] }) }));

export const characterEquipment = pgTable('character_equipment', {
  userId: uuid('user_id').notNull().references(() => users.id),
  slot: text('slot', { enum: ['title', 'frame', 'emblem', 'companion'] }).notNull(),
  itemId: text('item_id').notNull(),
}, (table) => ({
  equippedSlot: primaryKey({ columns: [table.userId, table.slot] }),
}));

export const characters = pgTable('characters', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id),
  name: text('name').notNull(),
  title: text('title'),
  archetype: text('archetype'),
  avatarUrl: text('avatar_url'),
  faction: text('faction'),
  motto: text('motto'),
  bannerUrl: text('banner_url'),
  natalSymbol: text('natal_symbol'),
  seasonalSymbol: text('seasonal_symbol'),
  lore: text('lore'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const characterEras = pgTable('character_eras', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id),
  name: text('name').notNull(),
  startsOn: date('starts_on'),
  endsOn: date('ends_on'),
  motto: text('motto'),
  reflection: text('reflection'),
});

export const arenas = pgTable('arenas', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id),
  name: text('name').notNull(),
  description: text('description'),
  slug: text('slug').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
});

export const quests = pgTable('quests', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id),
  arenaId: uuid('arena_id').notNull().references(() => arenas.id),
  title: text('title').notNull(),
  description: text('description'),
  type: text('type', { enum: ['DAILY','WEEKLY','SIDE','MAIN','BOSS','MAINTENANCE','RECOVERY','EXPLORATION',
    'CAMPAIGN','TRAINING','CREATIVE','HABIT','MILESTONE'] }).notNull(),
  difficulty: text('difficulty', { enum: ['TRIVIAL','EASY','NORMAL','HARD','EPIC','BOSS'] }).notNull(),
  xpReward: integer('xp_reward').notNull(),
  status: text('status', { enum: ['DRAFT','ACTIVE','COMPLETED','ABANDONED'] }).notNull().default('ACTIVE'),
  dueAt: timestamp('due_at', { withTimezone: true }),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const questCompletions = pgTable('quest_completions', {
  id: uuid('id').primaryKey().defaultRandom(),
  questId: uuid('quest_id').notNull().references(() => quests.id),
  userId: uuid('user_id').notNull().references(() => users.id),
  completedAt: timestamp('completed_at', { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  userQuestUnique: unique('quest_completion_unique').on(table.questId),
}));

export const talentDefinitions = pgTable('talent_definitions', {
  userId: uuid('user_id').notNull().references(() => users.id),
  id: uuid('id').notNull(),
  name: text('name').notNull(),
  branch: text('branch').notNull(),
}, (table) => ({ ownerTalent: primaryKey({ columns: [table.userId, table.id] }) }));

export const talentEvidence = pgTable('talent_evidence', {
  userId: uuid('user_id').notNull().references(() => users.id),
  id: uuid('id').notNull(),
  talentId: text('talent_id').notNull(),
  questId: uuid('quest_id').references(() => quests.id),
  summary: text('summary').notNull(),
  day: date('occurred_on').notNull(),
}, (table) => ({
  ownerProof: primaryKey({ columns: [table.userId, table.id] }),
  ownerQuest: unique().on(table.userId, table.talentId, table.questId),
}));

export const xpTransactions = pgTable('xp_transactions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id),
  characterId: uuid('character_id').notNull().references(() => characters.id),
  arenaId: uuid('arena_id').references(() => arenas.id),
  questId: uuid('quest_id').references(() => quests.id),
  amount: integer('amount').notNull(),
  sourceType: text('source_type', { enum: ['QUEST_COMPLETION','ATTRIBUTE','DAILY_CHECKIN','REBIRTH','MOMENTUM','FAIR_ENEMY','RECOVERY','HUNT_BOSS'] }).notNull(),
  sourceId: uuid('source_id').notNull(),
  dailyCheckinId: uuid('daily_checkin_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const attributes = pgTable('attributes', {
  id: uuid('id').primaryKey().defaultRandom(),
  characterId: uuid('character_id').notNull().references(() => characters.id),
  name: text('name').notNull(),
  value: integer('value').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const dailyCheckins = pgTable('daily_checkins', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id),
  characterId: uuid('character_id').notNull().references(() => characters.id),
  entryDate: text('entry_date').notNull(),
  states: text('states'),
  questId: uuid('quest_id').references(() => quests.id),
  energy: integer('energy'),
  reflection: text('reflection'),
  archetype: text('archetype'),
  momentum: integer('momentum').notNull().default(0),
  resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  userDateUnique: unique('daily_checkin_user_date_unique').on(table.userId, table.entryDate),
}));

export const rebirths = pgTable('rebirths', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id),
  characterId: uuid('character_id').notNull().references(() => characters.id),
  rebirthType: text('rebirth_type'),
  metadata: text('metadata'),
  rebirthAt: timestamp('rebirth_at', { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const fairEnemies = pgTable('fair_enemies', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id),
  characterId: uuid('character_id').notNull().references(() => characters.id),
  entryDate: text('entry_date').notNull(),
  name: text('name').notNull(),
  difficulty: text('difficulty', { enum: ['NORMAL','HARD','EPIC'] }).notNull().default('NORMAL'),
  primaryAttribute: text('primary_attribute'),
  questId: uuid('quest_id').references(() => quests.id),
  action: text('action'),
  xpReward: integer('xp_reward').notNull().default(0),
  status: text('status', { enum: ['ACTIVE','DEFEATED','ABANDONED'] }).notNull().default('ACTIVE'),
  reflection: text('reflection'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
}, (table) => ({
  uniquePerDay: unique('fair_enemy_unique_per_day').on(table.characterId, table.entryDate),
}));

export const journalEntries = pgTable('journal_entries', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id),
  entryDate: text('entry_date').notNull(),
  built: text('built'),
  burned: text('burned'),
  protect: text('protect'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  journalUserDateUnique: unique('journal_user_date_unique').on(table.userId, table.entryDate),
}));
