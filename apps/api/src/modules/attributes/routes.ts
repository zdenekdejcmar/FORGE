import { FastifyPluginAsync } from 'fastify';
import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { attributes, characters, xpTransactions } from '../../../../../packages/db/src/schema';
import { applyDiminishingReturns } from '../../../../../packages/domain/src/index';
import { NotFoundError } from '../../shared/errors/http.js';

const attributeRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', async (_request, reply) => { reply.header('Cache-Control', 'no-store'); });

  app.get('/', { preHandler: [app.authenticate] }, async (request, reply) => {
    const userId = request.user!.id;
    const character = await app.db.select().from(characters).where(eq(characters.userId, userId)).limit(1);
    if (character.length === 0) {
      reply.send([]);
      return;
    }
    const rows = await app.db.select().from(attributes).where(eq(attributes.characterId, character[0].id));
    reply.send(rows);
  });

  app.post('/', { preHandler: [app.authenticate] }, async (request, reply) => {
    const body = z.object({ name: z.string().trim().min(1).max(100),
      value: z.number().int().min(-2147483648).max(2147483647).optional() }).strict().parse(request.body);
    const userId = request.user!.id;
    const character = await app.db.select().from(characters).where(eq(characters.userId, userId)).limit(1);
    if (character.length === 0) return reply.code(400).send({ error: { code: 'NO_CHARACTER', message: 'No character found.' } });
    const result = await app.db.insert(attributes).values({ characterId: character[0].id, name: body.name, value: body.value ?? 0 }).returning();
    reply.code(201).send(result[0]);
  });

  app.post('/:id/award', { preHandler: [app.authenticate] }, async (request) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const { amount } = z.object({ amount: z.number().int().positive().max(10000).default(1) })
      .strict().parse(request.body ?? {});
    const userId = request.user!.id;
    return app.db.transaction(async (tx) => {
      const [attr] = await tx.select({ id: attributes.id, characterId: attributes.characterId })
        .from(attributes).innerJoin(characters, eq(characters.id, attributes.characterId))
        .where(and(eq(attributes.id, id), eq(characters.userId, userId))).for('update', { of: attributes });
      if (!attr) throw new NotFoundError('ATTRIBUTE_NOT_FOUND', 'Attribute not found.');
      const [recent] = await tx.select({ count: sql<number>`count(*)::int` }).from(xpTransactions).where(and(
        eq(xpTransactions.userId, userId), eq(xpTransactions.characterId, attr.characterId),
        eq(xpTransactions.sourceType, 'ATTRIBUTE'), eq(xpTransactions.sourceId, attr.id),
        sql`${xpTransactions.createdAt} > now() - interval '24 hours'`,
      ));
      const [award] = await tx.insert(xpTransactions).values({
        userId, characterId: attr.characterId, amount: applyDiminishingReturns(amount, recent.count),
        sourceType: 'ATTRIBUTE', sourceId: attr.id,
      }).returning();
      return award;
    });
  });
};

export default attributeRoutes;
