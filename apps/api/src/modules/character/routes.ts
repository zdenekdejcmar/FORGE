import { FastifyPluginAsync } from 'fastify';
import { eq, sql } from 'drizzle-orm';
import { characters, xpTransactions, attributes, users } from '../../../../../packages/db/src/schema';
import { characterSchema } from '../../../../../packages/validation/src/index';
import { CORE_ATTRIBUTES } from '@forge/domain';
import { ConflictError, NotFoundError, ValidationError } from '../../shared/errors/http.js';

const characterRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', async (_request, reply) => { reply.header('Cache-Control', 'no-store'); });
  app.post('/', { preHandler: [app.authenticate] }, async (request, reply) => {
    const userId = request.user!.id;
    const parsed = characterSchema.safeParse(request.body);
    if (!parsed.success) throw new ValidationError('Invalid character payload.');
    const data = parsed.data;
    const character = await app.db.transaction(async (tx) => {
      await tx.select({id:users.id}).from(users).where(eq(users.id,userId)).for('update');
      const [existing] = await tx.select({id:characters.id}).from(characters).where(eq(characters.userId,userId)).limit(1);
      if (existing) throw new ConflictError('CHARACTER_ALREADY_EXISTS', 'A character already exists for this user.');
      const [created] = await tx.insert(characters).values({
        userId, name:data.name, title:data.title || null, archetype:data.archetype || null,
        lore:data.lore || null, avatarUrl:data.avatarUrl || null, bannerUrl:data.bannerUrl || null,
        faction:data.faction || null, motto:data.motto || null, natalSymbol:data.natalSymbol || null,
        seasonalSymbol:data.seasonalSymbol || null,
      }).returning();
      await tx.insert(attributes).values(CORE_ATTRIBUTES.map((name) => ({characterId:created.id,name,value:0})));
      return created;
    });
    reply.code(201).send(character);
  });

  app.get('/', { preHandler: [app.authenticate] }, async (request, reply) => {
    const userId = request.user!.id;
    const item = await app.db.select().from(characters).where(eq(characters.userId, userId)).limit(1);
    if (item.length === 0) {
      reply.send(null);
      return;
    }

    const totalXp = await app.db.select({ totalXp: sql<number>`COALESCE(SUM(amount), 0)::int` }).from(xpTransactions).where(eq(xpTransactions.userId, userId));
    reply.send({ ...item[0], totalXp: Number(totalXp[0]?.totalXp ?? 0) });
  });

  app.patch('/', { preHandler: [app.authenticate] }, async (request, reply) => {
    const userId = request.user!.id;
    const existing = await app.db.select().from(characters).where(eq(characters.userId, userId)).limit(1);
    if (existing.length === 0) {
      throw new NotFoundError('CHARACTER_NOT_FOUND', 'Character not found.');
    }

    const parsed = characterSchema.partial().safeParse(request.body);
    if (!parsed.success) throw new ValidationError('Invalid character update payload.');

    const updateData = {
      ...parsed.data,
      title: parsed.data.title ?? existing[0].title,
      archetype: parsed.data.archetype ?? existing[0].archetype,
      lore: parsed.data.lore ?? existing[0].lore,
      avatarUrl: parsed.data.avatarUrl ?? existing[0].avatarUrl,
      updatedAt: new Date(),
    };

    const updated = await app.db.update(characters).set(updateData).where(eq(characters.userId, userId)).returning();
    reply.send(updated[0]);
  });
};

export default characterRoutes;
