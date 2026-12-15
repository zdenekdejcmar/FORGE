import { FastifyPluginAsync } from 'fastify';
import { and, eq, getTableColumns, sql } from 'drizzle-orm';
import { z } from 'zod';
import { arenas, characters, xpTransactions } from '../../../../../packages/db/src/schema';
import { calculateLevelProgress, getXpProgressForLevel } from '../../../../../packages/domain/src/index';

const progressionRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', async (_request, reply) => { reply.header('Cache-Control', 'no-store'); });

  function arenaProgress(userId: string, id?: string) {
    const ledger = app.db.select({
      arenaId: xpTransactions.arenaId,
      total: sql<number>`sum(${xpTransactions.amount})::float8`.as('arena_xp'),
    }).from(xpTransactions).where(eq(xpTransactions.userId, userId)).groupBy(xpTransactions.arenaId).as('arena_ledger');
    return app.db.select({ ...getTableColumns(arenas), totalXp: sql<number>`coalesce(${ledger.total}, 0)` })
      .from(arenas).leftJoin(ledger, eq(arenas.id, ledger.arenaId))
      .where(and(eq(arenas.userId, userId), id ? eq(arenas.id, id) : undefined));
  }

  function withProgress(arena: Awaited<ReturnType<typeof arenaProgress>>[number]) {
    return { ...arena, ...calculateLevelProgress(arena.totalXp) };
  }
  app.get('/character', { preHandler: [app.authenticate] }, async (request, reply) => {
    const userId = request.user!.id;
    const character = await app.db.select().from(characters).where(eq(characters.userId, userId)).limit(1);
    if (character.length === 0) {
      reply.send({ level: 1, totalXp: 0, xpIntoLevel: 0, xpRemaining: 0, progressPercent: 0 });
      return;
    }

    const row = await app.db.select({ totalXp: sql<number>`COALESCE(SUM(amount), 0)::int` }).from(xpTransactions).where(eq(xpTransactions.userId, userId));
    const result = getXpProgressForLevel(Number(row[0]?.totalXp ?? 0));
    reply.send({
      level: result.level,
      totalXp: result.totalXp,
      xpIntoLevel: result.xpIntoLevel,
      xpRemaining: result.xpRemaining,
      progressPercent: Number(result.progressPercent.toFixed(2)),
    });
  });

  app.get('/arenas', { preHandler: [app.authenticate] }, async (request) => {
    return (await arenaProgress(request.user!.id)).map(withProgress);
  });

  app.get('/arenas/:id', { preHandler: [app.authenticate] }, async (request, reply) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const [arena] = await arenaProgress(request.user!.id, id).limit(1);
    if (!arena) {
      reply.code(404).send({ error: { code: 'ARENA_NOT_FOUND', message: 'Arena not found.' } });
      return;
    }

    reply.send(withProgress(arena));
  });

  app.get('/xp-transactions', { preHandler: [app.authenticate] }, async (request, reply) => {
    const rows = await app.db.select().from(xpTransactions).where(eq(xpTransactions.userId, request.user!.id)).orderBy(sql`created_at DESC`);
    reply.send(rows);
  });
};

export default progressionRoutes;
