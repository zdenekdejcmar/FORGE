import { FastifyPluginAsync } from 'fastify';
import { and, desc, eq, sql } from 'drizzle-orm';
import { rebirths, characters, xpTransactions } from '../../../../../packages/db/src/schema';
import { computeRebirthMultiplier } from '../../../../../packages/domain/src/index';

const rebirthRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', async (_request, reply) => { reply.header('Cache-Control', 'no-store'); });

  app.post('/', { preHandler: [app.authenticate] }, async (request, reply) => {
    const userId = request.user!.id;
    const rebirth = await app.db.transaction(async (tx) => {
      const [character] = await tx.select({ id: characters.id }).from(characters)
        .where(eq(characters.userId, userId)).limit(1).for('update');
      if (!character) return;
      const [previous] = await tx.select({ count: sql<number>`count(*)::int` }).from(rebirths)
        .where(and(eq(rebirths.userId, userId), eq(rebirths.characterId, character.id)));
      const [created] = await tx.insert(rebirths).values({ userId, characterId: character.id, rebirthType: 'GENERIC' }).returning();
      await tx.insert(xpTransactions).values({
        userId, characterId: character.id, amount: Math.max(1, Math.floor(10 * computeRebirthMultiplier(previous.count))),
        sourceType: 'REBIRTH', sourceId: created.id,
      });
      return created;
    });
    if (!rebirth) return reply.code(400).send({ error: { code: 'NO_CHARACTER' } });
    reply.code(201).send(rebirth);
  });

  app.get('/current', { preHandler: [app.authenticate] }, async (request, reply) => {
    const rows = await app.db.select().from(rebirths).where(eq(rebirths.userId, request.user!.id))
      .orderBy(desc(rebirths.rebirthAt), desc(rebirths.id));
    const now = new Date();
    const current = rows.find((r) => {
      try {
        const meta = JSON.parse(r.metadata ?? '{}');
        return meta?.startsAt ? new Date(meta.startsAt) <= now : true;
      } catch {
        return false;
      }
    });
    reply.send(current ?? null);
  });
};

export default rebirthRoutes;
