import type { FastifyPluginAsync } from 'fastify';
import { and, desc, eq, isNotNull, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { characterEras, users } from '../../../../../packages/db/src/schema.js';
import { ConflictError, ValidationError } from '../../shared/errors/http.js';
import { todayForUser } from '../campaign/day.js';

export const eraSummary = {
  id: characterEras.id, name: characterEras.name, startsOn: characterEras.startsOn,
  endsOn: characterEras.endsOn, motto: characterEras.motto,
};

const eraChange = z.object({
  activeId: z.string().uuid().nullable(),
  mode: z.enum(['edit', 'start']),
  name: z.string().trim().min(1).max(100),
  startsOn: z.string().date().nullable(),
  motto: z.string().trim().max(250).nullable(),
  reflection: z.string().trim().max(3000).nullable().optional(),
}).strict();

const eraRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', async (_request, reply) => { reply.header('Cache-Control', 'no-store'); });
  app.addHook('preHandler', app.authenticate);

  app.get('/', async (request) => app.db.select(eraSummary).from(characterEras)
    .where(eq(characterEras.userId, request.user!.id)).orderBy(desc(characterEras.endsOn), desc(characterEras.startsOn)));
  app.get('/private', async (request) => app.db.select({ ...eraSummary, reflection: characterEras.reflection })
    .from(characterEras).where(eq(characterEras.userId, request.user!.id))
    .orderBy(desc(characterEras.endsOn), desc(characterEras.startsOn)));

  app.put('/', async (request) => {
    const data = eraChange.parse(request.body);
    const userId = request.user!.id;
    const today = await todayForUser(app.db, userId);
    if (data.startsOn && data.startsOn > today) throw new ValidationError('Začátek éry nemůže být v budoucnosti.');
    return app.db.transaction(async (tx) => {
      await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for('update');
      const [active] = await tx.select().from(characterEras).where(and(eq(characterEras.userId, userId), isNull(characterEras.endsOn)));
      if ((active?.id ?? null) !== data.activeId || (data.mode === 'edit' && !active)) {
        throw new ConflictError('ERA_CHANGED', 'Éra se změnila. Načtěte ji znovu.');
      }
      const fields = { name: data.name, startsOn: data.startsOn, motto: data.motto, reflection: data.reflection };
      const [previousEra] = await tx.select({ endsOn: characterEras.endsOn }).from(characterEras)
        .where(and(eq(characterEras.userId, userId), isNotNull(characterEras.endsOn)))
        .orderBy(desc(characterEras.endsOn)).limit(1);
      if (previousEra?.endsOn && (!data.startsOn || data.startsOn < previousEra.endsOn)) {
        throw new ValidationError('Začátek éry musí navazovat na uzavřené éry.');
      }
      if (data.mode === 'edit' && active) {
        const [updated] = await tx.update(characterEras).set(fields).where(eq(characterEras.id, active.id)).returning(eraSummary);
        return updated;
      }
      if (active) {
        if (!data.startsOn || (active.startsOn && data.startsOn < active.startsOn)) {
          throw new ValidationError('Začátek nové éry musí být známý a nesmí předcházet současné éře.');
        }
        await tx.update(characterEras).set({ endsOn: data.startsOn }).where(eq(characterEras.id, active.id));
      }
      const [created] = await tx.insert(characterEras).values({ userId, ...fields }).returning(eraSummary);
      return created;
    });
  });
};
export default eraRoutes;
