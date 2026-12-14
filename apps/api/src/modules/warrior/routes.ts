import type { FastifyPluginAsync } from 'fastify';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { users, warriorPerformances, warriorRecords } from '../../../../../packages/db/src/schema.js';
import { lifts, type Lift } from '../../../../../packages/domain/src/living-character.js';
import { ConflictError, NotFoundError, ValidationError } from '../../shared/errors/http.js';
import { todayForUser } from '../campaign/day.js';
import { evaluatePersonalAchievements } from '../character/achievements.js';

const uuid = z.string().uuid();
const calendarDate = z.string().date().refine((value) => value >= '0001-01-01');
const performanceInput = z.object({
  grams: z.number().int().min(1).max(1_000_000),
  performedOn: calendarDate.nullable(),
}).strict();
const newPerformance = performanceInput.extend({
  id: uuid,
  lift: z.enum(lifts),
  performedOn: calendarDate,
});
const performanceFields = {
  id: warriorPerformances.id,
  grams: warriorPerformances.grams,
  performedOn: warriorPerformances.performedOn,
  baseline: warriorPerformances.baseline,
};
const recordFields = {
  performanceId: warriorRecords.performanceId,
  lift: warriorRecords.lift,
  grams: warriorRecords.grams,
  performedOn: warriorRecords.performedOn,
  awardedAt: warriorRecords.awardedAt,
};

const warriorRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', async (_request, reply) => { reply.header('Cache-Control', 'no-store'); });
  app.addHook('preHandler', app.authenticate);

  app.get('/summary', async (request) => {
    const owner = eq(warriorPerformances.userId, request.user!.id);
    const best = await app.db.selectDistinctOn([warriorPerformances.lift], {
      lift: warriorPerformances.lift,
      ...performanceFields,
    }).from(warriorPerformances).where(owner)
      .orderBy(warriorPerformances.lift, desc(warriorPerformances.grams), desc(warriorPerformances.baseline),
        warriorPerformances.performedOn, warriorPerformances.id);
    const records = Object.fromEntries(best.map((row) => [row.lift, row])) as Partial<Record<Lift, typeof best[number]>>;
    const totalGrams = lifts.every((lift) => records[lift])
      ? best.reduce((sum, row) => sum + row.grams, 0)
      : null;
    return { records, totalGrams };
  });

  app.get('/records', async (request) => app.db.select(recordFields).from(warriorRecords)
    .where(eq(warriorRecords.userId, request.user!.id))
    .orderBy(desc(warriorRecords.awardedAt), warriorRecords.performanceId));

  app.get('/lifts/:lift', async (request) => {
    const { lift } = z.object({ lift: z.enum(lifts) }).parse(request.params);
    return app.db.select(performanceFields).from(warriorPerformances)
      .where(and(eq(warriorPerformances.userId, request.user!.id), eq(warriorPerformances.lift, lift)))
      .orderBy(warriorPerformances.performedOn, warriorPerformances.id);
  });

  app.post('/baseline', async (request) => {
    const data = z.object({ lift: z.enum(lifts), grams: performanceInput.shape.grams }).strict().parse(request.body);
    const userId = request.user!.id;
    return app.db.transaction(async (tx) => {
      await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for('update');
      const [existing] = await tx.select(performanceFields).from(warriorPerformances)
        .where(and(eq(warriorPerformances.userId, userId), eq(warriorPerformances.lift, data.lift)))
        .orderBy(desc(warriorPerformances.grams)).limit(1);
      if (existing) return existing;
      const [saved] = await tx.insert(warriorPerformances).values({ ...data, userId, baseline: true }).returning(performanceFields);
      return saved;
    });
  });

  app.post('/performances', async (request, reply) => {
    const data = newPerformance.parse(request.body);
    const userId = request.user!.id;
    if (data.performedOn > await todayForUser(app.db, userId)) {
      throw new ValidationError('Datum výkonu nemůže být v budoucnosti.');
    }

    const result = await app.db.transaction(async (tx) => {
      await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for('update');
      const owner = eq(warriorPerformances.userId, userId);
      const [existing] = await tx.select().from(warriorPerformances)
        .where(and(owner, eq(warriorPerformances.id, data.id)));
      if (existing) {
        return { id: existing.id, record: false };
      }

      const [best] = await tx.select({ grams: warriorPerformances.grams }).from(warriorPerformances)
        .where(and(owner, eq(warriorPerformances.lift, data.lift))).orderBy(desc(warriorPerformances.grams)).limit(1);
      const [awarded] = await tx.select({ grams: warriorRecords.grams }).from(warriorRecords)
        .where(and(eq(warriorRecords.userId, userId), eq(warriorRecords.lift, data.lift)))
        .orderBy(desc(warriorRecords.grams)).limit(1);
      const [inserted] = await tx.insert(warriorPerformances).values({ ...data, userId })
        .onConflictDoNothing().returning({ id: warriorPerformances.id });
      if (!inserted) throw new ConflictError('PERFORMANCE_EXISTS', 'Výkon už existuje.');

      const record = !!best && data.grams > Math.max(best.grams, awarded?.grams ?? 0);
      if (record) {
        await tx.insert(warriorRecords).values({
          performanceId: data.id, userId, lift: data.lift, grams: data.grams, performedOn: data.performedOn,
        });
      }
      return { id: data.id, record };
    });
    if (result.record) await evaluatePersonalAchievements(app,userId);
    return reply.send(result);
  });

  app.put('/performances/:id', async (request) => {
    const { id } = z.object({ id: uuid }).parse(request.params);
    const data = performanceInput.parse(request.body);
    const userId = request.user!.id;
    if (data.performedOn && data.performedOn > await todayForUser(app.db, userId)) {
      throw new ValidationError('Datum výkonu nemůže být v budoucnosti.');
    }
    return app.db.transaction(async (tx) => {
      await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for('update');
      const target = and(eq(warriorPerformances.id, id), eq(warriorPerformances.userId, userId));
      const [existing] = await tx.select({ baseline: warriorPerformances.baseline }).from(warriorPerformances).where(target);
      if (!existing) throw new NotFoundError('PERFORMANCE_NOT_FOUND', 'Výkon nebyl nalezen.');
      if (!data.performedOn && !existing.baseline) throw new ValidationError('Zadejte datum výkonu.');
      const [updated] = await tx.update(warriorPerformances).set(data).where(target).returning(performanceFields);
      return updated;
    });
  });
};

export default warriorRoutes;
