import { FastifyPluginAsync } from 'fastify';
import { and, eq, getTableColumns, isNotNull, isNull, sql } from 'drizzle-orm';
import { calculateLevelProgress, realmIds } from '@forge/domain';
import { arenas, huntEncounters, personalWorldArenas, questCompletions, quests, realmEntries, users, warriorRecords, xpTransactions } from '../../../../../packages/db/src/schema';
import { arenaSchema } from '../../../../../packages/validation/src/index';
import { ConflictError, NotFoundError, ValidationError } from '../../shared/errors/http.js';
import { z } from 'zod';
import { todayForUser } from '../campaign/day.js';

const arenaRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', async (_request, reply) => { reply.header('Cache-Control', 'no-store'); });

  app.post('/', { preHandler: [app.authenticate] }, async (request, reply) => {
    const parsed = arenaSchema.safeParse(request.body);
    if (!parsed.success) throw new ValidationError('Invalid arena payload.');

    const slug = parsed.data.slug || parsed.data.name.toLowerCase().replace(/\s+/g, '-');
    const userId = request.user!.id;
    const created = await app.db.transaction(async (tx) => {
      await tx.select({id:users.id}).from(users).where(eq(users.id,userId)).for('update');
      const [existing] = await tx.select({id:arenas.id}).from(arenas)
        .where(and(eq(arenas.userId,userId),eq(arenas.slug,slug),isNull(arenas.deletedAt))).limit(1);
      if (existing) throw new ConflictError('ARENA_ALREADY_EXISTS', 'An arena with that slug already exists.');
      const [row] = await tx.insert(arenas).values({userId,name:parsed.data.name,description:parsed.data.description || null,slug}).returning();
      return row;
    });
    reply.code(201).send(created);
  });

  app.get('/', { preHandler: [app.authenticate] }, async (request, reply) => {
    const userId = request.user!.id;
    const {archived} = z.object({archived:z.literal('1').optional()}).parse(request.query);
    const ledger = app.db.select({arenaId:xpTransactions.arenaId,total:sql<number>`sum(amount)::int`.as('total')})
      .from(xpTransactions).where(eq(xpTransactions.userId,userId)).groupBy(xpTransactions.arenaId).as('ledger');
    const counts = app.db.select({arenaId:quests.arenaId,
      active:sql<number>`count(*) filter (where status = 'ACTIVE')::int`.as('active'),
      completed:sql<number>`count(${questCompletions.id})::int`.as('completed'),
    }).from(quests).leftJoin(questCompletions, and(eq(questCompletions.questId, quests.id), eq(questCompletions.userId, userId)))
      .where(eq(quests.userId,userId)).groupBy(quests.arenaId).as('counts');
    const rows = await app.db.select({...getTableColumns(arenas),
      totalXp:sql<number>`coalesce(${ledger.total},0)`,
      activeQuestCount:sql<number>`coalesce(${counts.active},0)`,
      completedQuestCount:sql<number>`coalesce(${counts.completed},0)`,
    }).from(arenas).leftJoin(ledger,eq(arenas.id,ledger.arenaId)).leftJoin(counts,eq(arenas.id,counts.arenaId))
      .where(and(eq(arenas.userId,userId),archived ? isNotNull(arenas.deletedAt) : isNull(arenas.deletedAt)));
    reply.send(rows.map((arena) => ({ ...arena, ...calculateLevelProgress(arena.totalXp) })));
  });

  app.get('/map', { preHandler: [app.authenticate] }, async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const userId = request.user!.id;
    const day = await todayForUser(app.db, userId);
    const ledger = app.db.select({
      arenaId: xpTransactions.arenaId,
      total: sql<number>`sum(${xpTransactions.amount})::int`.as('ledger_xp'),
    }).from(xpTransactions).where(eq(xpTransactions.userId, userId)).groupBy(xpTransactions.arenaId).as('map_ledger');
    const questCounts = app.db.select({
      arenaId: quests.arenaId,
      active: sql<number>`count(*) filter (where ${quests.status} = 'ACTIVE')::int`.as('active_quests'),
      completed: sql<number>`count(${questCompletions.id})::int`.as('completed_quests'),
      milestones: sql<number>`count(${questCompletions.id}) filter (where ${quests.type} = 'MILESTONE')::int`.as('milestone_quests'),
    }).from(quests).leftJoin(questCompletions, and(eq(questCompletions.questId, quests.id), eq(questCompletions.userId, userId)))
      .where(eq(quests.userId, userId))
      .groupBy(quests.arenaId).as('map_quests');
    const encounterArena = sql<string>`${huntEncounters.target}->>'arenaId'`;
    const activeBosses = app.db.select({
      arenaId: encounterArena.as('boss_arena_id'),
      total: sql<number>`count(*)::int`.as('active_bosses'),
    }).from(huntEncounters).where(and(eq(huntEncounters.userId, userId), eq(huntEncounters.day, day), isNull(huntEncounters.defeatedAt)))
      .groupBy(encounterArena).as('map_bosses');

    const [assignments, owned, milestones, campaigns] = await Promise.all([
      app.db.select({ realm: personalWorldArenas.realm, arenaId: personalWorldArenas.arenaId })
        .from(personalWorldArenas).where(eq(personalWorldArenas.userId, userId)),
      app.db.select({
        id: arenas.id, slug: arenas.slug,
        totalXp: sql<number>`coalesce(${ledger.total},0)`,
        activeQuests: sql<number>`coalesce(${questCounts.active},0)`,
        completedQuests: sql<number>`coalesce(${questCounts.completed},0)`,
        questMilestones: sql<number>`coalesce(${questCounts.milestones},0)`,
        activeBosses: sql<number>`coalesce(${activeBosses.total},0)`,
      }).from(arenas)
        .leftJoin(ledger, eq(arenas.id, ledger.arenaId))
        .leftJoin(questCounts, eq(arenas.id, questCounts.arenaId))
        .leftJoin(activeBosses, eq(sql<string>`${arenas.id}::text`, activeBosses.arenaId))
        .where(and(eq(arenas.userId, userId), isNull(arenas.deletedAt))),
      app.db.execute<{ realm: string; total: number }>(sql`
        SELECT ${realmEntries.realm} AS realm, count(*)::int AS total
        FROM ${realmEntries}
        WHERE ${realmEntries.userId} = ${userId} AND ${realmEntries.deletedAt} IS NULL
          AND ((${realmEntries.realm} = 'developer' AND
            (${realmEntries.kind} = 'output' OR (${realmEntries.kind} = 'milestone' AND ${realmEntries.values}->>'status' = 'reported')))
            OR (${realmEntries.realm} = 'discipline' AND ${realmEntries.kind} = 'milestone'))
        GROUP BY ${realmEntries.realm}
        UNION ALL
        SELECT 'warrior', count(*)::int FROM ${warriorRecords} WHERE ${warriorRecords.userId} = ${userId}
      `),
      app.db.execute<{ arenaId: string; total: number }>(sql`
        SELECT arena.id AS "arenaId", count(*)::int AS total
        FROM campaign_projects
        CROSS JOIN LATERAL jsonb_array_elements_text(plan->'arenaIds') AS arena(id)
        WHERE user_id = ${userId} AND completed_at IS NULL AND plan->>'startsOn' <= ${day}
        GROUP BY arena.id
      `),
    ]);

    return realmIds.flatMap((realm) => {
      const assignment = assignments.find((item) => item.realm === realm);
      const arena = assignment ? owned.find(({id}) => id === assignment.arenaId) : owned.find(({slug}) => slug === realm);
      if (!arena) return [];
      const {level, progressPercent} = calculateLevelProgress(arena.totalXp);
      return [{realm, arenaId:arena.id, totalXp:arena.totalXp, level, progressPercent,
        activeQuests:arena.activeQuests, completedQuests:arena.completedQuests, activeBosses:arena.activeBosses,
        milestones:arena.questMilestones + (milestones.rows.find((item) => item.realm === realm)?.total ?? 0),
        activeCampaigns:campaigns.rows.find((item) => item.arenaId === arena.id)?.total ?? 0}];
    });
  });

  app.put('/:id/archive', { preHandler:[app.authenticate] }, async (request) => {
    const {id} = z.object({id:z.string().uuid()}).parse(request.params);
    const {archived} = z.object({archived:z.boolean()}).strict().parse(request.body);
    const userId = request.user!.id;
    return app.db.transaction(async (tx) => {
      await tx.select({id:users.id}).from(users).where(eq(users.id,userId)).for('update');
      const [item] = await tx.select().from(arenas).where(and(eq(arenas.id,id),eq(arenas.userId,userId)));
      if (!item) throw new NotFoundError('ARENA_NOT_FOUND','Aréna se nenašla.');
      if (archived === !!item.deletedAt) return item;
      if (!archived) {
        const [duplicate] = await tx.select({id:arenas.id}).from(arenas)
          .where(and(eq(arenas.userId,userId),eq(arenas.slug,item.slug),isNull(arenas.deletedAt)));
        if (duplicate) throw new ConflictError('ARENA_ALREADY_EXISTS','Tento identifikátor už používá otevřená aréna.');
      }
      const [row] = await tx.update(arenas).set({deletedAt:archived ? new Date() : null,updatedAt:new Date()})
        .where(eq(arenas.id,id)).returning();
      return row;
    });
  });

  app.get('/:id', { preHandler: [app.authenticate] }, async (request, reply) => {
    const params = request.params as { id: string };
    const item = await app.db.select().from(arenas).where(and(eq(arenas.id, params.id), eq(arenas.userId, request.user!.id), isNull(arenas.deletedAt))).limit(1);
    if (item.length === 0) throw new NotFoundError('ARENA_NOT_FOUND', 'Arena not found.');

    const totalXpRow = await app.db.select({ totalXp: sql<number>`COALESCE(SUM(amount), 0)::float8` }).from(xpTransactions)
      .where(and(eq(xpTransactions.arenaId, item[0].id), eq(xpTransactions.userId, request.user!.id)));
    reply.send({ ...item[0], totalXp: Number(totalXpRow[0]?.totalXp ?? 0) });
  });

  app.patch('/:id', { preHandler: [app.authenticate] }, async (request, reply) => {
    const params = request.params as { id: string };
    const item = await app.db.select().from(arenas).where(and(eq(arenas.id, params.id), eq(arenas.userId, request.user!.id), isNull(arenas.deletedAt))).limit(1);
    if (item.length === 0) throw new NotFoundError('ARENA_NOT_FOUND', 'Arena not found.');

    const parsed = arenaSchema.partial().safeParse(request.body);
    if (!parsed.success) throw new ValidationError('Invalid arena update payload.');

    const values = {
      ...parsed.data,
      description: parsed.data.description ?? item[0].description,
      updatedAt: new Date(),
    };

    const updated = await app.db.update(arenas).set(values).where(eq(arenas.id, params.id)).returning();
    reply.send(updated[0]);
  });

  app.delete('/:id', { preHandler: [app.authenticate] }, async (request, reply) => {
    const params = request.params as { id: string };
    const item = await app.db.select().from(arenas).where(and(eq(arenas.id, params.id), eq(arenas.userId, request.user!.id), isNull(arenas.deletedAt))).limit(1);
    if (item.length === 0) throw new NotFoundError('ARENA_NOT_FOUND', 'Arena not found.');

    const questCount = await app.db.select({ count: sql<number>`COUNT(*)::int` }).from(quests).where(eq(quests.arenaId, item[0].id));
    const xpCount = await app.db.select({ count: sql<number>`COUNT(*)::int` }).from(xpTransactions).where(eq(xpTransactions.arenaId, item[0].id));

    if (Number(questCount[0]?.count ?? 0) > 0 || Number(xpCount[0]?.count ?? 0) > 0) {
      await app.db.update(arenas).set({ deletedAt: new Date(), updatedAt: new Date() }).where(eq(arenas.id, item[0].id));
      reply.send({ success: true, softDeleted: true });
      return;
    }

    await app.db.delete(arenas).where(eq(arenas.id, item[0].id));
    reply.send({ success: true, softDeleted: false });
  });
};

export default arenaRoutes;
