import type { FastifyPluginAsync } from 'fastify';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { personalTemplates, personalWorlds } from '../../../../../packages/db/src/schema.js';
import { restorePersonalWorld } from '../../../../../packages/db/src/personal-world.js';
import { NotFoundError } from '../../shared/errors/http.js';

const personalRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', async (_request, reply) => { reply.header('Cache-Control', 'no-store'); });
  app.addHook('preHandler', app.authenticate);
  app.get('/', async (request) => {
    const id = request.user!.id;
    const [active] = await app.db.select().from(personalWorlds).where(eq(personalWorlds.userId, id));
    const templates = active ? await app.db.select({
      key: personalTemplates.key, arenaId: personalTemplates.arenaId, realm: personalTemplates.realm,
      title: personalTemplates.title, note: personalTemplates.note, kind: personalTemplates.kind, archived: personalTemplates.archived,
    }).from(personalTemplates).where(eq(personalTemplates.userId, id)).orderBy(personalTemplates.realm, personalTemplates.title) : [];
    return { enabled: !!active, templates };
  });
  app.post('/restore', async (request) => {
    const result = await restorePersonalWorld(app.db, request.user!.id);
    if (!result) throw new NotFoundError('WORLD_NOT_ENABLED', 'Osobní šablony nejsou pro tento účet nastavené.');
    return result;
  });
  app.patch('/:key', async (request) => {
    const { key } = z.object({ key: z.string().max(180) }).parse(request.params);
    const changes = z.object({ title: z.string().trim().min(3).max(140).optional(),
      note: z.string().trim().max(1000).optional(), archived: z.boolean().optional(),
    }).strict().refine((value) => Object.keys(value).length > 0).parse(request.body);
    const [row] = await app.db.update(personalTemplates).set(changes).where(and(eq(personalTemplates.userId, request.user!.id),
      eq(personalTemplates.key, key))).returning({ key: personalTemplates.key });
    if (!row) throw new NotFoundError('TEMPLATE_NOT_FOUND', 'Šablona se nenašla.');
    return row;
  });
  app.delete('/:key', async (request, reply) => {
    const { key } = z.object({ key: z.string().max(180) }).parse(request.params);
    await app.db.delete(personalTemplates).where(and(eq(personalTemplates.userId, request.user!.id), eq(personalTemplates.key, key)));
    return reply.code(204).send();
  });
};
export default personalRoutes;
