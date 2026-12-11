import type { FastifyPluginAsync } from 'fastify';
import { and, desc, eq } from 'drizzle-orm';
import { journalEntries } from '../../../../../packages/db/src/schema.js';
import { journalDateSchema, journalSchema } from '../../../../../packages/validation/src/index.js';
import { NotFoundError, ValidationError } from '../../shared/errors/http.js';
import { todayForUser } from '../campaign/day.js';

const publicFields = {
  id: journalEntries.id, entryDate: journalEntries.entryDate, createdAt: journalEntries.createdAt, updatedAt: journalEntries.updatedAt,
};

const journalRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', async (_request, reply) => { reply.header('Cache-Control', 'no-store'); });
  app.addHook('preHandler', app.authenticate);

  app.get('/private', async (request) => {
    const userId = request.user!.id;
    const entries = await app.db.select().from(journalEntries).where(eq(journalEntries.userId, userId))
      .orderBy(desc(journalEntries.entryDate));
    return { entries, today: await todayForUser(app.db, userId) };
  });

  app.put('/:date', async (request, reply) => {
    const { date } = request.params as { date: string };
    const parsedDate = journalDateSchema.safeParse(date);
    if (!parsedDate.success) throw new ValidationError('Zadejte platné datum deníku.');
    const parsedBody = journalSchema.safeParse(request.body);
    if (!parsedBody.success) throw new ValidationError('Zkontrolujte obsah deníku.');

    const userId = request.user!.id;
    const data = {
      built: parsedBody.data.built || null,
      burned: parsedBody.data.burned || null,
      protect: parsedBody.data.protect || null,
      updatedAt: new Date(),
    };
    const [created] = await app.db.insert(journalEntries).values({ ...data, userId, entryDate: parsedDate.data })
      .onConflictDoNothing({ target: [journalEntries.userId, journalEntries.entryDate] }).returning(publicFields);
    if (created) return reply.code(201).send(created);
    const [updated] = await app.db.update(journalEntries).set(data)
      .where(and(eq(journalEntries.userId, userId), eq(journalEntries.entryDate, parsedDate.data))).returning(publicFields);
    return updated;
  });

  app.get('/:date', async (request) => {
    const { date } = request.params as { date: string };
    const parsedDate = journalDateSchema.safeParse(date);
    if (!parsedDate.success) throw new ValidationError('Zadejte platné datum deníku.');
    const [row] = await app.db.select(publicFields).from(journalEntries)
      .where(and(eq(journalEntries.userId, request.user!.id), eq(journalEntries.entryDate, parsedDate.data)));
    if (!row) throw new NotFoundError('JOURNAL_NOT_FOUND', 'Záznam deníku nebyl nalezen.');
    return row;
  });

  app.get('/', async (request) => app.db.select(publicFields).from(journalEntries)
    .where(eq(journalEntries.userId, request.user!.id)).orderBy(desc(journalEntries.entryDate)));
};

export default journalRoutes;