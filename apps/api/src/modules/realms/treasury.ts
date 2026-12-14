import type { FastifyPluginAsync } from 'fastify';
import { and, desc, eq, isNotNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import { treasuryEntries } from '../../../../../packages/db/src/schema.js';
import { calendarDay, phaseTimeZone, treasuryCategories, treasuryEstimate, treasuryKinds, type TreasuryCategory, type TreasuryInput } from '@forge/domain';
import { ConflictError, NotFoundError, ValidationError } from '../../shared/errors/http.js';

const uuid = z.string().uuid();
const revision = z.number().int().min(1).max(2_000_000_000);
const money = z.number().int().max(100_000_000_000);
const input = z.object({
  kind: z.enum(treasuryKinds),
  title: z.string().trim().min(1).max(160),
  day: z.string().date().refine((value) => value >= '0001-01-01'),
  amount: money.min(-100_000_000_000).nullable(),
  assigned: money.min(0).nullable(),
  category: z.custom<TreasuryCategory>((value) => typeof value === 'string' && Object.hasOwn(treasuryCategories, value)).nullable(),
  confirmed: z.boolean(),
}).strict();
const today = () => calendarDay(new Date(), phaseTimeZone);

function validate(entry: TreasuryInput) {
  const actual = entry.kind === 'income' || entry.kind === 'expense';
  const checkpoint = entry.kind === 'checkpoint';
  if ((actual || checkpoint) && entry.day > today()) throw new ValidationError('Zadej dnešní nebo dřívější datum.');
  if (checkpoint && entry.amount === null) throw new ValidationError('Zadej částku k uzávěrce dne.');
  if (actual && (entry.amount === null || entry.amount <= 0)) throw new ValidationError('Příjem nebo výdaj vyžaduje kladnou částku.');
  if (!checkpoint && entry.amount !== null && entry.amount < 0) throw new ValidationError('Zadej nezápornou částku.');
  if (entry.kind !== 'fund' && entry.assigned !== null) throw new ValidationError('Přiřazenou částku může mít fond.');
  if (!checkpoint && !actual && entry.confirmed) throw new ValidationError('Ověření patří k uskutečněné položce nebo checkpointu.');
  return entry;
}

const fields = { id: treasuryEntries.id, data: treasuryEntries.data, revision: treasuryEntries.revision };

const treasuryRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', async (_request, reply) => { reply.header('Cache-Control', 'no-store'); });
  app.addHook('preHandler', app.authenticate);

  function owned(userId: string, id: string) {
    return and(eq(treasuryEntries.userId, userId), eq(treasuryEntries.id, id));
  }

  app.get('/', async (request) => {
    const rows = await app.db.select(fields).from(treasuryEntries)
      .where(and(eq(treasuryEntries.userId, request.user!.id), isNotNull(treasuryEntries.data)))
      .orderBy(desc(sql`${treasuryEntries.data}->>'day'`), desc(treasuryEntries.createdAt), desc(treasuryEntries.id));
    const entries = rows.flatMap(({ id, data, revision }) => data ? [{ ...input.parse(data), id, revision }] : []);
    return { entries, today: today(), estimate: treasuryEstimate(entries) };
  });

  app.post('/entries', async (request, reply) => {
    const { id, entry } = z.object({ id: uuid, entry: input }).strict().parse(request.body);
    const userId = request.user!.id;
    const [saved] = await app.db.insert(treasuryEntries).values({ id, userId, data: validate(entry) })
      .onConflictDoNothing().returning(fields);
    if (saved?.data) return reply.code(201).send({ ...input.parse(saved.data), id, revision: saved.revision });
    const [current] = await app.db.select(fields).from(treasuryEntries).where(owned(userId, id));
    if (!current?.data) throw new ConflictError('TREASURY_ENTRY_REMOVED', 'Tento záznam už byl smazán.');
    return { ...input.parse(current.data), id, revision: current.revision };
  });

  async function change(userId: string, id: string, expected: number, data: TreasuryInput | null) {
    const target = owned(userId, id);
    const [updated] = await app.db.update(treasuryEntries).set({ data, revision: expected + 1 })
      .where(and(target, isNotNull(treasuryEntries.data), eq(treasuryEntries.revision, expected)))
      .returning(fields);
    if (updated) return updated;
    const [current] = await app.db.select(fields).from(treasuryEntries).where(target);
    if (current && !current.data && !data) return current;
    if (!current?.data) throw new NotFoundError('TREASURY_ENTRY_MISSING', 'Záznam nebyl nalezen.');
    throw new ConflictError('TREASURY_CHANGED', 'Záznam se mezitím změnil. Obnov přehled.');
  }

  app.put('/entries/:id', async (request) => {
    const { id } = z.object({ id: uuid }).parse(request.params);
    const { entry, revision: expected } = z.object({ entry: input, revision }).strict().parse(request.body);
    const saved = await change(request.user!.id, id, expected, validate(entry));
    return { ...input.parse(saved.data), id, revision: saved.revision };
  });

  app.delete('/entries/:id', async (request, reply) => {
    const { id } = z.object({ id: uuid }).parse(request.params);
    const { revision: expected } = z.object({ revision }).strict().parse(request.body);
    await change(request.user!.id, id, expected, null);
    return reply.code(204).send();
  });
};

export default treasuryRoutes;
