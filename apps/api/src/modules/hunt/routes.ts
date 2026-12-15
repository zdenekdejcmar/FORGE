import { isDeepStrictEqual } from 'node:util';
import type { FastifyPluginAsync } from 'fastify';
import { and, desc, eq, inArray, ne } from 'drizzle-orm';
import { z } from 'zod';
import { calendarDay, creatureIds, creatureSource, huntDifficulties, huntMoods, huntSlots,
  type CreatureId, type EveningExecution, type HuntDay, type HuntHistory, type HuntStored,
  type MorningSummary, type MorningVision, type WeeklyRaid } from '@forge/domain';
import { arenas, dailyHuntSections, questCompletions, quests, users } from '../../../../../packages/db/src/schema.js';
import { ConflictError, ValidationError } from '../../shared/errors/http.js';
import { timeZoneForUser } from '../campaign/day.js';

const uuid = z.string().uuid().nullable();
const note = z.string().trim().max(2500);
const title = z.string().trim().min(1).max(140);
const creature = z.custom<CreatureId>((id) => typeof id === 'string' && creatureIds.some((available) => available === id));
const target = z.object({ title, condition: z.string().trim().min(1).max(500), difficulty: z.enum(huntDifficulties),
  arenaId: uuid, questId: uuid, creatureId: creature, source: z.literal(creatureSource) }).strict();
const win = z.object({ result: z.string().trim().min(1).max(500), arenaId: uuid, questId: uuid,
  plannedSlot: z.enum(huntSlots).nullable(), creatureId: creature.nullable(), source: z.literal(creatureSource).nullable() }).strict()
  .refine(({ creatureId, source }) => Boolean(creatureId) === Boolean(source));
const slots = <T extends z.ZodTypeAny>(entry: T) =>
  z.object({ main: entry.optional(), side1: entry.optional(), side2: entry.optional() }).strict();
const payloads = {
  morning: slots(target),
  evening: z.object({ wins: slots(win), gratitude: note, reflection: note, lesson: note, mood: z.enum(huntMoods).or(z.literal('')) }).strict(),
  raid: z.object({ title, condition: z.string().trim().min(1).max(500), completed: z.boolean() }).strict(),
};

function monday(day: string) {
  const date = new Date(day + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
  return date.toISOString().slice(0, 10);
}

const queryDate = z.object({ day: z.string().date().optional() });

function stored<T>(row: typeof dailyHuntSections.$inferSelect): HuntStored<T> {
  return { value: row.body as T, revision: row.revision, savedAt: row.savedAt?.toISOString() };
}

const huntRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', async (_request, reply) => { reply.header('Cache-Control', 'no-store'); });
  app.addHook('preHandler', app.authenticate);
  async function dateFor(userId: string, requested?: string) {
    const timeZone = await timeZoneForUser(app.db, userId);
    const today = calendarDay(new Date(), timeZone);
    const day = requested ?? today;
    if (day > today || day < '2000-01-03') throw new ValidationError('Zadej datum od roku 2000 do dneška.');
    return { day, timeZone, week: monday(day) };
  }
  app.get('/', async (request): Promise<HuntDay> => {
    const userId = request.user!.id;
    const { day, timeZone, week } = await dateFor(userId, queryDate.parse(request.query).day);
    const rows = await app.db.select().from(dailyHuntSections).where(and(eq(dailyHuntSections.userId, userId),
      inArray(dailyHuntSections.day, [day, week])));
    const read = <T>(section: keyof typeof payloads, key: string): HuntStored<T> | null => {
      const row = rows.find((item) => item.day === key && item.section === section);
      return row ? stored<T>(row) : null;
    };
    return { day, week, timeZone: rows.find((row) => row.day === day && row.section !== 'raid')?.timeZone ?? timeZone,
      morning: read<MorningVision>('morning', day), evening: read<EveningExecution>('evening', day), raid: read<WeeklyRaid>('raid', week) };
  });
  app.get('/morning-summary', async (request): Promise<MorningSummary> => {
    const userId = request.user!.id;
    const { day, timeZone } = await dateFor(userId);
    const [row] = await app.db.select().from(dailyHuntSections).where(and(eq(dailyHuntSections.userId, userId),
      eq(dailyHuntSections.day, day), eq(dailyHuntSections.section, 'morning')));
    const morning = row ? stored<MorningVision>(row) : null;
    const targets = huntSlots.flatMap(slot => {
      const target = morning?.value[slot];
      return target ? [{ slot, title: target.title, creatureId: target.creatureId }] : [];
    });
    return { day, timeZone: row?.timeZone ?? timeZone, savedAt: morning?.savedAt, targets };
  });
  app.get('/history', async (request): Promise<HuntHistory> => {
    const rows = await app.db.select().from(dailyHuntSections).where(and(eq(dailyHuntSections.userId, request.user!.id),
      ne(dailyHuntSections.section, 'raid'))).orderBy(desc(dailyHuntSections.day)).limit(400);
    const history = new Map<string, HuntHistory[number]>();
    for (const row of rows) {
      const item = history.get(row.day) ?? { day: row.day, timeZone: row.timeZone, morning: null, evening: null };
      if (row.section === 'morning') item.morning = stored<MorningVision>(row);
      if (row.section === 'evening') item.evening = stored<EveningExecution>(row);
      history.set(row.day, item);
    }
    return Array.from(history.values());
  });
  app.put('/:section', async (request) => {
    const userId = request.user!.id;
    const { section } = z.object({ section: z.enum(['morning','evening','raid']) }).parse(request.params);
    const input = z.object({ day: z.string().date(), revision: z.number().int().nonnegative(), value: z.unknown() }).strict().parse(request.body);
    const { day, week, timeZone } = await dateFor(userId, input.day);
    const key = section === 'raid' ? week : day;
    const value = payloads[section].parse(input.value);
    const links = section === 'morning' ? Object.values(value as MorningVision)
      : section === 'evening' ? Object.values((value as EveningExecution).wins) : [];
    return app.db.transaction(async (tx) => {
      await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for('update');
      const ownerDay = and(eq(dailyHuntSections.userId, userId), eq(dailyHuntSections.day, key));
      const filter = and(ownerDay, eq(dailyHuntSections.section, section));
      const [existing] = await tx.select().from(dailyHuntSections).where(filter);
      if (existing && isDeepStrictEqual(existing.body, value)) return { ...stored(existing), newVictory:false };
      if ((existing?.revision ?? 0) !== input.revision) throw new ConflictError('HUNT_CHANGED', 'Tento záznam se mezitím změnil. Načti uloženou verzi.');
      const arenaIds = [...new Set(links.flatMap((link) => link?.arenaId ?? []))];
      const questIds = [...new Set(links.flatMap((link) => link?.questId ?? []))];
      const ownedArenas = arenaIds.length ? await tx.select({id: arenas.id}).from(arenas)
        .where(and(eq(arenas.userId, userId), inArray(arenas.id, arenaIds))) : [];
      const ownedQuests = questIds.length === 0 ? [] : section === 'evening'
        ? await tx.select({id: questCompletions.questId}).from(questCompletions)
          .where(and(eq(questCompletions.userId, userId), inArray(questCompletions.questId, questIds)))
        : await tx.select({id: quests.id}).from(quests).where(and(eq(quests.userId, userId), inArray(quests.id, questIds)));
      if (ownedArenas.length !== arenaIds.length || ownedQuests.length !== questIds.length) {
        throw new ValidationError('Vyber vlastní arénu. K vítězství lze připojit pouze dokončený vlastní quest.');
      }
      const [adjacent] = section === 'raid' ? [] : await tx.select({ timeZone: dailyHuntSections.timeZone })
        .from(dailyHuntSections).where(and(ownerDay, ne(dailyHuntSections.section, 'raid'))).limit(1);
      const revision = input.revision + 1;
      const savedAt = new Date();
      if (existing) await tx.update(dailyHuntSections).set({ body: value, revision, savedAt }).where(filter);
      else await tx.insert(dailyHuntSections).values({ userId, day: key, section, timeZone: adjacent?.timeZone ?? timeZone, body: value, revision, savedAt });
      const newVictory=section==='evening' && Object.keys((value as EveningExecution).wins)
        .some((slot)=>!Object.prototype.hasOwnProperty.call((existing?.body as EveningExecution|undefined)?.wins??{},slot));
      return { value, revision, savedAt: savedAt.toISOString(), newVictory };
    });
  });
};

export default huntRoutes;
