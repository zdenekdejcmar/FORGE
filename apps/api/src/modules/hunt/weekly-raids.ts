import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { date, integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { quests, questCompletions, users } from '../../../../../packages/db/src/schema.js';
import { raidProgress, type RaidPhase, type RaidRun } from '../../../../../packages/domain/src/weekly-raid.js';
import { ConflictError, NotFoundError, ValidationError } from '../../shared/errors/http.js';

const runs = pgTable('weekly_raid_runs', {
  id:uuid('id').primaryKey(),
  userId:uuid('user_id').notNull().references(() => users.id),
  title:text('title').notNull(),
  week:date('week').notNull(),
  phases:jsonb('phases').$type<RaidPhase[]>().notNull(),
  completed:jsonb('completed').$type<Record<string,string>>().notNull().default({}),
  state:text('state', {enum:['active','completed','abandoned']}).notNull().default('active'),
  revision:integer('revision').notNull().default(1),
  finishedAt:timestamp('finished_at', {withTimezone:true}),
  archivedAt:timestamp('archived_at', {withTimezone:true}),
});

const week = z.string().date().refine(day => day >= '2000-01-03' && day <= '9999-12-20'
  && new Date(day + 'T00:00:00Z').getUTCDay() === 1, 'Vyber pondělí daného týdne.');
const phase = z.object({title:z.string().trim().min(1).max(100), role:z.enum(['main','support']),
  conditions:z.array(z.string().trim().min(1).max(500)).min(1).max(8),questId:z.string().uuid().nullable()}).strict();
const definition = z.object({id:z.string().uuid(), title:z.string().trim().min(1).max(140), week,
  phases:z.array(phase).min(1).max(8).refine(phases => phases.filter(phase => phase.role === 'main').length === 1,
    'Raid potřebuje právě jednoho hlavního protivníka.')}).strict();
const revision = z.number().int().positive();
const changes = z.discriminatedUnion('kind', [
  z.object({kind:z.literal('step'),revision,phase:z.number().int().nonnegative(),step:z.number().int().nonnegative()}).strict(),
  z.object({kind:z.literal('reschedule'),revision,week}).strict(),
  z.object({kind:z.literal('complete'),revision}).strict(),
  z.object({kind:z.literal('abandon'),revision}).strict(),
  z.object({kind:z.literal('archive'),revision}).strict(),
]);

function view({id,title,week,phases,completed,state,revision,finishedAt,archivedAt}: typeof runs.$inferSelect): RaidRun {
  return {id,title,week,phases,completed,state,revision,finishedAt:finishedAt?.toISOString() ?? null,archivedAt:archivedAt?.toISOString() ?? null};
}

const weeklyRaidRoutes: FastifyPluginAsync = async app => {
  app.addHook('onRequest', async (_request,reply) => { reply.header('Cache-Control','no-store'); });
  app.addHook('preHandler', app.authenticate);

  app.get('/', async request => {
    const records = await app.db.select().from(runs).where(eq(runs.userId,request.user!.id))
      .orderBy(desc(runs.week),runs.id);
    return records.map(view);
  });

  app.post('/', async request => {
    const userId = request.user!.id;
    const input = definition.parse(request.body);
    return app.db.transaction(async tx => {
      await tx.select({id:users.id}).from(users).where(eq(users.id,userId)).for('update');
      const ownerRun = and(eq(runs.id,input.id),eq(runs.userId,userId));
      const [existing] = await tx.select().from(runs).where(ownerRun);
      if (existing) return view(existing);
      const requiredQuests = [...new Set(input.phases.flatMap(({questId}) => questId ? [questId] : []))];
      if (requiredQuests.length) {
        const owned = await tx.select({id:quests.id}).from(quests).where(and(eq(quests.userId,userId),inArray(quests.id,requiredQuests)));
        if (owned.length !== requiredQuests.length) throw new ValidationError('K raidu můžeš připojit pouze vlastní questy.');
      }
      const [created] = await tx.insert(runs).values({...input,userId}).onConflictDoNothing().returning();
      if (!created) throw new ConflictError('RAID_ID_CONFLICT','Raid s tímto identifikátorem nelze vytvořit.');
      return view(created);
    });
  });

  app.patch('/:id', async request => {
    const {id} = z.object({id:z.string().uuid()}).parse(request.params);
    const change = changes.parse(request.body);
    return app.db.transaction(async tx => {
      const userId = request.user!.id;
      const ownerRun = and(eq(runs.id,id),eq(runs.userId,userId));
      const [record] = await tx.select().from(runs).where(ownerRun).for('update');
      if (!record) throw new NotFoundError('RAID_NOT_FOUND','Raid nebyl nalezen.');
      if ((change.kind === 'archive' && record.archivedAt)
        || (change.kind === 'complete' && record.state === 'completed')
        || (change.kind === 'abandon' && record.state === 'abandoned')
        || (change.kind === 'reschedule' && record.week === change.week)
        || (change.kind === 'step' && record.completed[`${change.phase}:${change.step}`])) return view(record);
      if (record.revision !== change.revision) throw new ConflictError('RAID_CHANGED','Raid se mezitím změnil. Načti jeho aktuální stav.');
      const next: Partial<typeof runs.$inferInsert> = {revision:record.revision + 1};
      const now = new Date();
      if (change.kind === 'archive') next.archivedAt = now;
      else {
        if (record.state !== 'active' || record.archivedAt) throw new ConflictError('RAID_CLOSED','Uzavřený nebo archivovaný raid je jen pro čtení.');
        const progress = raidProgress(record);
        switch (change.kind) {
          case 'reschedule': next.week = change.week; break;
          case 'abandon': next.state = 'abandoned'; next.finishedAt = now; break;
          case 'complete':
            if (progress.completed !== progress.total) throw new ConflictError('RAID_INCOMPLETE','Nejdřív potvrď splnění všech podmínek.');
            next.state = 'completed'; next.finishedAt = now;
            break;
          case 'step': {
            const stage = record.phases[change.phase];
            if (!stage?.conditions[change.step]) throw new ValidationError('Podmínka raidu neexistuje.');
            if (change.phase !== progress.activePhase) throw new ConflictError('RAID_STAGE_LOCKED','Nejdřív splň podmínky aktuální fáze.');
            if (stage.questId) {
              const [completion] = await tx.select({id:questCompletions.id}).from(questCompletions)
                .where(and(eq(questCompletions.userId,userId),eq(questCompletions.questId,stage.questId)));
              if (!completion) throw new ConflictError('RAID_QUEST_OPEN','Nejdřív dokonči navázaný quest.');
            }
            next.completed = {...record.completed,[`${change.phase}:${change.step}`]:now.toISOString()};
          }
        }
      }
      const [updated] = await tx.update(runs).set(next).where(ownerRun).returning();
      return view(updated);
    });
  });
};

export default weeklyRaidRoutes;
