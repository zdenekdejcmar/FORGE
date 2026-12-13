import type { FastifyPluginAsync } from 'fastify';
import { and, eq, isNotNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import { characterEquipment, huntEncounters, questCompletions, warriorRecords, xpTransactions } from '../../../../../packages/db/src/schema.js';
import { companions, equipment, equipmentSlots, getLevelFromXp, unlockedEquipment, type Inventory } from '../../../../../packages/domain/src/index.js';
import { ForbiddenError, ValidationError } from '../../shared/errors/http.js';

const equipmentRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', async (_request, reply) => { reply.header('Cache-Control', 'no-store'); });
  app.addHook('preHandler', app.authenticate);

  async function inventory(userId: string): Promise<Inventory> {
    const [xp, records, current, questWins, bossWins] = await Promise.all([
      app.db.select({ total: sql<number>`coalesce(sum(${xpTransactions.amount}), 0)::float8` })
        .from(xpTransactions).where(eq(xpTransactions.userId, userId)),
      app.db.select({ total: sql<number>`count(*)::float8` }).from(warriorRecords).where(eq(warriorRecords.userId, userId)),
      app.db.select({ slot: characterEquipment.slot, id: characterEquipment.itemId }).from(characterEquipment)
        .where(eq(characterEquipment.userId, userId)),
      app.db.select({ total: sql<number>`count(*)::float8` }).from(questCompletions).where(eq(questCompletions.userId, userId)),
      app.db.select({id:huntEncounters.id}).from(huntEncounters)
        .where(and(eq(huntEncounters.userId,userId),isNotNull(huntEncounters.defeatedAt))).limit(1),
    ]);
    const unlocked = unlockedEquipment(getLevelFromXp(xp[0].total), records[0].total, questWins[0].total, bossWins.length);
    const equipped = Object.fromEntries(current.filter(({ id }) => unlocked.includes(id)).map(({ slot, id }) => [slot, id]));
    return { unlocked, equipped };
  }

  app.get('/', async (request) => inventory(request.user!.id));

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
