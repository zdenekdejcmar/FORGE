import { and, eq, isNull, sql, desc } from 'drizzle-orm';
import { integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import type { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { achievementCategories, achievementRarities, achievementSources, type PersonalAchievement } from '@forge/domain';
import { ConflictError, NotFoundError } from '../../shared/errors/http.js';

const definitions = pgTable('personal_achievements', {
  id:uuid('id').primaryKey(),
  userId:uuid('user_id').notNull(),
  title:text('title').notNull(),
  description:text('description').notNull(),
  category:text('category',{enum:achievementCategories}).notNull(),
  rarity:text('rarity',{enum:achievementRarities}).notNull(),
  source:text('source',{enum:achievementSources}).notNull(),
  goal:integer('goal').notNull(),
  earnedAt:timestamp('earned_at',{withTimezone:true}),
  archivedAt:timestamp('archived_at',{withTimezone:true}),
  createdAt:timestamp('created_at',{withTimezone:true}).notNull().defaultNow(),
});

const copy = {
  title:z.string().trim().min(1).max(100),
  description:z.string().trim().max(800),
  category:z.enum(achievementCategories),
  rarity:z.enum(achievementRarities),
};
const metadata = z.object(copy).strict();
const definition = z.object({...copy,id:z.string().uuid(),source:z.enum(achievementSources),goal:z.number().int().min(1).max(10_000)}).strict()
  .refine(({source,goal}) => source !== 'manual' || goal === 1);
const identity = z.object({id:z.string().uuid()});
type Counts = {quests:number;bosses:number;records:number};
const observed = (userId:string) => sql`
  SELECT (SELECT count(*)::int FROM quest_completions WHERE user_id = ${userId}) AS quests,
    (SELECT count(*)::int FROM hunt_encounters WHERE user_id = ${userId} AND defeated_at IS NOT NULL) AS bosses,
    (SELECT count(*)::int FROM warrior_records WHERE user_id = ${userId}) AS records
`;

async function reconcile(app:FastifyInstance, userId:string) {
  await app.db.execute(sql`
    UPDATE personal_achievements AS achievement SET earned_at = now()
    FROM (${observed(userId)}) AS progress
    WHERE achievement.user_id = ${userId} AND achievement.earned_at IS NULL AND achievement.archived_at IS NULL
      AND achievement.goal <= CASE achievement.source
        WHEN 'quests' THEN progress.quests WHEN 'bosses' THEN progress.bosses WHEN 'records' THEN progress.records
      END
      AND EXISTS (SELECT 1 FROM personal_achievements WHERE user_id = ${userId} AND earned_at IS NULL AND archived_at IS NULL AND source <> 'manual')
  `);
}

export async function evaluatePersonalAchievements(app:FastifyInstance, userId:string) {
  try { await reconcile(app,userId); }
  catch { app.log.warn('Personal achievement evaluation deferred'); }
}

const personalAchievementRoutes:FastifyPluginAsync = async app => {
  app.addHook('onRequest', async (_request,reply) => { reply.header('Cache-Control','no-store'); });
  app.addHook('preHandler',app.authenticate);
  const ownerId = (userId:string,id:string) => and(eq(definitions.userId,userId),eq(definitions.id,id));

  app.get('/milestones', async (request) => {
    const userId = request.user!.id;
    const { rows } = await app.db.execute<{ kind: string; at: Date | string; day: string | null }>(sql`
      (
        SELECT 'hunt' AS kind, evening.saved_at AS at, evening.day::text AS day
        FROM daily_hunt_sections AS evening
        JOIN daily_hunt_sections AS morning ON morning.user_id = evening.user_id
          AND morning.day = evening.day AND morning.section = 'morning'
        WHERE evening.user_id = ${userId} AND evening.section = 'evening'
          AND evening.saved_at IS NOT NULL AND morning.saved_at IS NOT NULL
          AND coalesce(evening.body->'wins', '{}'::jsonb) <> '{}'::jsonb AND morning.body <> '{}'::jsonb
        ORDER BY evening.saved_at, evening.day LIMIT 1
      )
      UNION ALL
      (
        SELECT 'campaign', completed_at, NULL
        FROM campaign_projects WHERE user_id = ${userId} AND completed_at IS NOT NULL
        ORDER BY completed_at, id LIMIT 1
      )
      UNION ALL
      (
        SELECT 'record', awarded_at, NULL
        FROM warrior_records WHERE user_id = ${userId}
        ORDER BY awarded_at, performance_id LIMIT 1
      )
    `);
    return rows.map(({ kind, at, day }) => ({ kind, earnedAt: new Date(at).toISOString(), day }));
  });

  app.get('/',async (request):Promise<PersonalAchievement[]> => {
    const userId = request.user!.id;
    const list = await app.db.select().from(definitions).where(eq(definitions.userId,userId)).orderBy(desc(definitions.createdAt));
    if (!list.length) return [];
    const {rows:[counts]} = await app.db.execute<Counts>(observed(userId));
    return list.map(({id,title,description,category,rarity,source,goal,earnedAt,archivedAt}) => ({
      id,title,description,category,rarity,source,goal,earnedAt:earnedAt?.toISOString() ?? null,archivedAt:archivedAt?.toISOString() ?? null,
      progress:earnedAt ? goal : source === 'manual' ? 0 : Math.min(goal,counts[source]),
    }));
  });
  app.post('/',async (request,reply) => {
    const userId = request.user!.id;
    const input = definition.parse(request.body);
    await app.db.insert(definitions).values({...input,userId}).onConflictDoNothing();
    const [existing] = await app.db.select({id:definitions.id}).from(definitions).where(ownerId(userId,input.id));
    if (!existing) throw new ConflictError('ACHIEVEMENT_ID_TAKEN','Vygeneruj nové ID achievementu.');
    await reconcile(app,userId);
    return reply.code(201).send(existing);
  });
  app.put('/:id',async (request) => {
    const userId = request.user!.id;
    const {id} = identity.parse(request.params);
    const [saved] = await app.db.update(definitions).set(metadata.parse(request.body))
      .where(and(ownerId(userId,id),isNull(definitions.archivedAt))).returning({id:definitions.id});
    if (!saved) throw new NotFoundError('ACHIEVEMENT_MISSING','Aktivní achievement nebyl nalezen.');
    return saved;
  });
  app.post('/evaluate',async (request) => {
    await reconcile(app,request.user!.id);
    return {checked:true};
  });
  app.post('/:id/confirm',async request => {
    const {id} = identity.parse(request.params);
    const owner = ownerId(request.user!.id,id);
    await app.db.update(definitions).set({earnedAt:sql`now()`})
      .where(and(owner,eq(definitions.source,'manual'),isNull(definitions.archivedAt),isNull(definitions.earnedAt)));
    const [saved] = await app.db.select({earnedAt:definitions.earnedAt}).from(definitions).where(and(owner,eq(definitions.source,'manual')));
    if (!saved?.earnedAt) throw new NotFoundError('ACHIEVEMENT_MISSING','Ruční achievement nebyl nalezen.');
    return {earnedAt:saved.earnedAt.toISOString()};
  });
  app.post('/:id/archive',async request => {
    const {id} = identity.parse(request.params);
    const [saved] = await app.db.update(definitions).set({archivedAt:sql`COALESCE(${definitions.archivedAt},now())`})
      .where(ownerId(request.user!.id,id)).returning({id:definitions.id});
    if (!saved) throw new NotFoundError('ACHIEVEMENT_MISSING','Achievement nebyl nalezen.');
    return saved;
  });
};

export default personalAchievementRoutes;
