import type { FastifyPluginAsync } from 'fastify';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { realmEntries } from '../../../../../packages/db/src/schema.js';
import { realmIds, realms, type RealmField, type RealmId } from '../../../../../packages/domain/src/realms.js';
import { ConflictError, NotFoundError, ValidationError } from '../../shared/errors/http.js';
import { todayForUser } from '../campaign/day.js';

const uuid = z.string().uuid();
const entryFields = {
  id: realmEntries.id, kind: realmEntries.kind, title: realmEntries.title,
  entryDate: realmEntries.entryDate, values: realmEntries.values,
};
const input = z.object({
  kind: z.string().max(40),
  title: z.string().trim().min(1).max(160),
  entryDate: z.string().date().refine((value) => value >= '0001-01-01'),
  values: z.record(z.union([z.string(), z.number()])),
}).strict();

function fieldSchema(field: RealmField) {
  switch (field.type) {
    case 'number':
      return z.number().finite().min(field.min).max(field.max).refine((value) => {
        const units = value / field.step;
        return Math.abs(units - Math.round(units)) < 0.001;
      });
    case 'select':
      return z.string().refine((value) => field.options.some((option) => option.value === value));
    default:
      return z.string().trim().min(1).max(field.type === 'note' ? 4000 : 240);
  }
}

function parseEntry(realm: RealmId, data: unknown) {
  const entry = input.parse(data);
  const kind = realms[realm].kinds.find((option) => option.key === entry.kind);
  if (!kind) throw new ValidationError('Zvolený typ záznamu do této arény nepatří.');
  const fields = Object.fromEntries(kind.fields.map((field) => {
    const schema = fieldSchema(field);
    return [field.key, field.required ? schema : schema.optional()];
  }));
  const parsed = z.object(fields).strict().parse(entry.values);
  const values = Object.fromEntries(Object.entries(parsed)
    .filter((pair): pair is [string, string | number] => pair[1] !== undefined));
  return { ...entry, values };
}

const realmRoutes: FastifyPluginAsync<{ private: boolean }> = async (app, options) => {
  app.addHook('onRequest', async (_request, reply) => { reply.header('Cache-Control', 'no-store'); });
  app.addHook('preHandler', app.authenticate);

  function getRealm(params: unknown) {
    const { realm } = z.object({ realm: z.enum(realmIds) }).parse(params);
    if (realms[realm].private !== options.private) throw new NotFoundError('REALM_NOT_FOUND', 'Aréna nebyla nalezena.');
    return realm;
  }

  function owner(userId: string, realm: RealmId) {
    return and(eq(realmEntries.userId, userId), eq(realmEntries.realm, realm));
  }

  app.get('/:realm/entries', async (request) => {
    const realm = getRealm(request.params);
    const userId = request.user!.id;
    const entries = await app.db.select(entryFields).from(realmEntries)
      .where(and(owner(userId, realm), isNull(realmEntries.deletedAt)))
      .orderBy(desc(realmEntries.entryDate), desc(realmEntries.id));
    return { entries, today: await todayForUser(app.db, userId) };
  });

  app.post('/:realm/entries', async (request, reply) => {
    const realm = getRealm(request.params);
    const userId = request.user!.id;
    const { id, entry } = z.object({ id: uuid, entry: z.unknown() }).strict().parse(request.body);
    const data = parseEntry(realm, entry);
    if (data.entryDate > await todayForUser(app.db, userId)) throw new ValidationError('Zadejte dnešní nebo dřívější datum.');
    const [created] = await app.db.insert(realmEntries).values({ id, userId, realm, ...data }).onConflictDoNothing().returning(entryFields);
    if (created) return reply.code(201).send(created);
    const [existing] = await app.db.select(entryFields).from(realmEntries)
      .where(and(owner(userId, realm), eq(realmEntries.id, id), isNull(realmEntries.deletedAt)));
    if (!existing) throw new ConflictError('ENTRY_EXISTS', 'Záznam nelze uložit pod tímto identifikátorem.');
    return existing;
  });

  app.put('/:realm/entries/:id', async (request) => {
    const realm = getRealm(request.params);
    const userId = request.user!.id;
    const { id } = z.object({ id: uuid }).parse(request.params);
    const data = parseEntry(realm, request.body);
    if (data.entryDate > await todayForUser(app.db, userId)) throw new ValidationError('Zadejte dnešní nebo dřívější datum.');
    const [updated] = await app.db.update(realmEntries).set(data)
      .where(and(owner(userId, realm), eq(realmEntries.id, id), isNull(realmEntries.deletedAt))).returning(entryFields);
    if (!updated) throw new NotFoundError('ENTRY_NOT_FOUND', 'Záznam nebyl nalezen.');
    return updated;
  });

  app.delete('/:realm/entries/:id', async (request, reply) => {
    const realm = getRealm(request.params);
    const { id } = z.object({ id: uuid }).parse(request.params);
    const target = and(owner(request.user!.id, realm), eq(realmEntries.id, id));
    const [removed] = await app.db.update(realmEntries)
      .set({ deletedAt: new Date(), title: '', kind: 'deleted', entryDate: '0001-01-01', values: {} })
      .where(and(target, isNull(realmEntries.deletedAt))).returning({ id: realmEntries.id });
    if (!removed) {
      const [existing] = await app.db.select({ id: realmEntries.id }).from(realmEntries).where(target);
      if (!existing) throw new NotFoundError('ENTRY_NOT_FOUND', 'Záznam nebyl nalezen.');
    }
    return reply.code(204).send();
  });
};

export default realmRoutes;
