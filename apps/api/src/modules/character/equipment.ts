import type { FastifyPluginAsync } from 'fastify';
import { and, eq, isNotNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import { characterEquipment, huntEncounters, questCompletions, warriorRecords, xpTransactions } from '../../../../../packages/db/src/schema.js';
import { companions, equipment, equipmentSlots, getLevelFromXp, unlockedEquipment, xpRequiredForLevel,
  type Inventory, type RewardAcquisition } from '../../../../../packages/domain/src/index.js';
import { ForbiddenError, ValidationError } from '../../shared/errors/http.js';

const equipmentRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', async (_request, reply) => { reply.header('Cache-Control', 'no-store'); });
  app.addHook('preHandler', app.authenticate);

  async function inventory(userId: string, includeAcquisitions = false): Promise<Inventory> {
    const [xp, records, current, questWins, bossWins] = await Promise.all([
      app.db.select({ total: sql<number>`coalesce(sum(${xpTransactions.amount}), 0)::float8` })
        .from(xpTransactions).where(eq(xpTransactions.userId, userId)),
      app.db.select({ at:warriorRecords.awardedAt }).from(warriorRecords).where(eq(warriorRecords.userId, userId))
        .orderBy(warriorRecords.awardedAt, warriorRecords.performanceId)
        .limit(Math.max(...equipment.map(({records}) => records ?? 0))),
      app.db.select({ slot: characterEquipment.slot, id: characterEquipment.itemId }).from(characterEquipment)
        .where(eq(characterEquipment.userId, userId)),
      app.db.select({ at:questCompletions.completedAt, questId:questCompletions.questId }).from(questCompletions)
        .where(eq(questCompletions.userId, userId)).orderBy(questCompletions.completedAt, questCompletions.id)
        .limit(Math.max(...equipment.map(({completedQuests}) => completedQuests ?? 0))),
      app.db.select({at:huntEncounters.defeatedAt}).from(huntEncounters)
        .where(and(eq(huntEncounters.userId,userId),isNotNull(huntEncounters.defeatedAt)))
        .orderBy(huntEncounters.defeatedAt, huntEncounters.id)
        .limit(Math.max(...equipment.map(({bossVictories}) => bossVictories ?? 0))),
    ]);
    const unlocked = unlockedEquipment(getLevelFromXp(xp[0].total), records.length, questWins.length, bossWins.length);
    const equipped = Object.fromEntries(current.filter(({ id }) => unlocked.includes(id)).map(({ slot, id }) => [slot, id]));
    if (!includeAcquisitions || !unlocked.length) return { unlocked, equipped };
    const owned = equipment.filter(({id}) => unlocked.includes(id));
    const levels = [...new Set(owned.flatMap(({level}) => level ? [level] : []))];
    const levelEvents = levels.length ? (await app.db.execute<{ level: number; at: Date | string; questId: string | null }>(sql`
      WITH running AS (
        SELECT id, created_at, quest_id, sum(amount) OVER (ORDER BY created_at, id) AS total
        FROM xp_transactions WHERE user_id = ${userId}
      )
      SELECT threshold.level, event.created_at AS at, event.quest_id AS "questId"
      FROM (VALUES ${sql.join(levels.map((level) => sql`(${level}::int, ${xpRequiredForLevel(level)}::bigint)`), sql`, `)})
        AS threshold(level, xp)
      CROSS JOIN LATERAL (
        SELECT created_at, quest_id FROM running WHERE total >= threshold.xp ORDER BY created_at, id LIMIT 1
      ) AS event
    `)).rows : [];
    const acquisitions: Record<string, RewardAcquisition> = {};
    for (const item of owned) {
      const level = levelEvents.find((event) => event.level === item.level);
      const record = item.records ? records[item.records - 1] : undefined;
      const quest = item.completedQuests ? questWins[item.completedQuests - 1] : undefined;
      const boss = item.bossVictories ? bossWins[item.bossVictories - 1] : undefined;
      const events: RewardAcquisition[] = [];
      if (level) events.push({ acquiredAt:new Date(level.at).toISOString(), source:'level', questId:level.questId ?? undefined });
      if (record) events.push({ acquiredAt:record.at.toISOString(), source:'record' });
      if (quest) events.push({ acquiredAt:quest.at.toISOString(), source:'quest', questId:quest.questId });
      if (boss?.at) events.push({ acquiredAt:boss.at.toISOString(), source:'boss' });
      const last = events.sort((left, right) => right.acquiredAt.localeCompare(left.acquiredAt))[0];
      if (last) acquisitions[item.id] = last;
    }
    return { unlocked, equipped, acquisitions };
  }

  app.get('/', async (request) => inventory(request.user!.id, true));

  app.get('/companion-progress', async (request) => {
    const userId = request.user!.id;
    const [quests, record] = await Promise.all([
      app.db.select({ at: questCompletions.completedAt }).from(questCompletions).where(eq(questCompletions.userId, userId))
        .orderBy(questCompletions.completedAt).limit(Math.max(...companions.map(({completedQuests}) => completedQuests))),
      app.db.select({ at: warriorRecords.awardedAt }).from(warriorRecords).where(eq(warriorRecords.userId, userId))
        .orderBy(warriorRecords.awardedAt).limit(1),
    ]);
    return companions.map((companion) => {
      const needsRecord = 'records' in companion;
      const reached = quests[companion.completedQuests - 1]?.at;
      const firstRecord = record[0]?.at;
      const reachedAt = needsRecord && reached && firstRecord && firstRecord > reached ? firstRecord : reached;
      const unlockedAt = reachedAt && (!needsRecord || firstRecord) ? reachedAt.toISOString() : null;
      return { id: companion.id, quests: Math.min(quests.length, companion.completedQuests), needsRecord, hasRecord: !!firstRecord, unlockedAt };
    });
  });

  app.put('/:slot', async (request, reply) => {
    const userId = request.user!.id;
    const { slot } = z.object({ slot: z.enum(equipmentSlots) }).parse(request.params);
    const { itemId } = z.object({ itemId: z.string().max(80).nullable() }).strict().parse(request.body);
    if (itemId === null) {
      await app.db.delete(characterEquipment).where(and(eq(characterEquipment.userId, userId), eq(characterEquipment.slot, slot)));
      return reply.code(204).send();
    }
    if (!equipment.some((item) => item.slot === slot && item.id === itemId)) throw new ValidationError('Tato odměna do výbavy nepatří.');
    if (!(await inventory(userId)).unlocked.includes(itemId)) throw new ForbiddenError('Tato odměna zatím není odemčená.');
    await app.db.insert(characterEquipment).values({ userId, slot, itemId })
      .onConflictDoUpdate({ target: [characterEquipment.userId, characterEquipment.slot], set: { itemId } });
    return reply.code(204).send();
  });
};

export default equipmentRoutes;
