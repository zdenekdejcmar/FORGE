import type { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { and, desc, eq, isNotNull, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { characterEras, mysticAchievements, mysticPeriods, users } from '../../../../../packages/db/src/schema.js';
import { millisecondsPerDay, mysticMilestones } from '../../../../../packages/domain/src/living-character.js';
import { ConflictError, ValidationError } from '../../shared/errors/http.js';

type Transaction = Parameters<Parameters<FastifyInstance['db']['transaction']>[0]>[0];
type Period = typeof mysticPeriods.$inferSelect;
const uuid = z.string().uuid();
const changeStart = z.object({
  id: uuid,
  startedAt: z.string().datetime({ offset: true }),
  previousStartedAt: z.string().datetime({ offset: true }).nullable(),
}).strict();
const reset = z.object({ activeId: uuid, nextId: uuid }).strict();
const periodFields = { id: mysticPeriods.id, startedAt: mysticPeriods.startedAt, endedAt: mysticPeriods.endedAt,
  timeZone: mysticPeriods.timeZone, eraLabel: mysticPeriods.eraLabel };

async function newPeriodContext(tx: Transaction, userId: string) {
  const [era] = await tx.select({ name: characterEras.name }).from(characterEras)
    .where(and(eq(characterEras.userId, userId), isNull(characterEras.endsOn)));
  return { timeZone: 'Europe/Prague', eraLabel: era?.name ?? null };
}

async function award(tx: Transaction, period: Period, now: Date) {
  const earned = mysticMilestones.flatMap(({ days }) => {
    const reachedAt = new Date(period.startedAt.getTime() + days * millisecondsPerDay);
    return reachedAt <= now ? [{ userId: period.userId, days, reachedAt }] : [];
  });
  if (!earned.length) return [];
  return tx.insert(mysticAchievements).values(earned).onConflictDoNothing()
    .returning({ days: mysticAchievements.days });
}

const mysticRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', async (_request, reply) => { reply.header('Cache-Control', 'no-store'); });
  app.addHook('preHandler', app.authenticate);

  function withTracker(userId: string, change?: (tx: Transaction, active: Period | undefined, now: Date) => Promise<void>) {
    return app.db.transaction(async (tx) => {
      await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for('update');
      const owner = eq(mysticPeriods.userId, userId);
      const activeFilter = and(owner, isNull(mysticPeriods.endedAt));
      const [previous] = await tx.select().from(mysticPeriods).where(activeFilter);
      const now = new Date();
      const earned = previous ? await award(tx, previous, now) : [];
      if (change) await change(tx, previous, now);
      const [active] = await tx.select().from(mysticPeriods).where(activeFilter);
      if (active && change) earned.push(...await award(tx, active, now));
      const history = await tx.select(periodFields).from(mysticPeriods)
        .where(and(owner, isNotNull(mysticPeriods.endedAt))).orderBy(desc(mysticPeriods.endedAt));
      const milestones = await tx.select({ days: mysticAchievements.days, reachedAt: mysticAchievements.reachedAt })
        .from(mysticAchievements).where(eq(mysticAchievements.userId, userId)).orderBy(mysticAchievements.days);
      return {
        active: active ? { id: active.id, startedAt: active.startedAt, timeZone: active.timeZone, eraLabel: active.eraLabel } : null,
        history,
        milestones,
        newlyEarned: earned.map(({ days }) => days),
        serverTime: now,
      };
    });
  }

  app.post('/tracker/reveal', async (request) => withTracker(request.user!.id));

  app.put('/tracker/start', async (request) => {
    const input = changeStart.parse(request.body);
    const userId = request.user!.id;
    return withTracker(userId, async (tx, active, now) => {
      const startedAt = new Date(input.startedAt);
      if (!Number.isFinite(startedAt.getTime()) || startedAt > now || startedAt.getUTCFullYear() < 1) {
        throw new ValidationError('Zadejte platný začátek v minulosti.');
      }
      if (active?.id === input.id && active.startedAt.getTime() === startedAt.getTime()) return;
      if (active && (active.id !== input.id || active.startedAt.toISOString() !== input.previousStartedAt)) {
        throw new ConflictError('TRACKER_CHANGED', 'Období se mezitím změnilo. Otevřete tracker znovu.');
      }
      if (!active && input.previousStartedAt) {
        throw new ConflictError('TRACKER_CHANGED', 'Období se mezitím změnilo. Otevřete tracker znovu.');
      }
      const [last] = await tx.select({ endedAt: mysticPeriods.endedAt }).from(mysticPeriods)
        .where(and(eq(mysticPeriods.userId, userId), isNotNull(mysticPeriods.endedAt)))
        .orderBy(desc(mysticPeriods.endedAt)).limit(1);
      if (last?.endedAt && startedAt < last.endedAt) {
        throw new ValidationError('Zadejte čas po konci předchozího období.');
      }
      if (active) {
        await tx.update(mysticPeriods).set({ startedAt }).where(eq(mysticPeriods.id, active.id));
      } else {
        const [created] = await tx.insert(mysticPeriods).values({ id: input.id, userId, startedAt, ...await newPeriodContext(tx, userId) })
          .onConflictDoNothing().returning({ id: mysticPeriods.id });
        if (!created) throw new ConflictError('TRACKER_CHANGED', 'Otevřete tracker znovu.');
      }
    });
  });

  app.post('/tracker/reset', async (request) => {
    const { activeId, nextId } = reset.parse(request.body);
    const userId = request.user!.id;
    return withTracker(userId, async (tx, active, now) => {
      if (active?.id === nextId && activeId !== nextId) return;
      if (!active || active.id !== activeId || activeId === nextId) {
        throw new ConflictError('TRACKER_CHANGED', 'Období se mezitím změnilo. Otevřete tracker znovu.');
      }
      await tx.update(mysticPeriods).set({ endedAt: now }).where(eq(mysticPeriods.id, active.id));
      const [created] = await tx.insert(mysticPeriods).values({ id: nextId, userId, startedAt: now, ...await newPeriodContext(tx, userId) })
        .onConflictDoNothing().returning({ id: mysticPeriods.id });
      if (!created) throw new ConflictError('TRACKER_CHANGED', 'Otevřete tracker znovu.');
    });
  });
};

export default mysticRoutes;
