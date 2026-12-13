import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { and, desc, eq, isNotNull } from 'drizzle-orm';
import { bossProgress, calendarDay, huntSlots, type BossEncounter, type BossStage, type HuntTarget, type MorningVision } from '@forge/domain';
import { characters, dailyHuntSections, huntEncounters, questCompletions, users, xpTransactions } from '../../../../../packages/db/src/schema.js';
import { ConflictError, NotFoundError, ValidationError } from '../../shared/errors/http.js';
import { timeZoneForUser } from '../campaign/day.js';
import { evaluatePersonalAchievements } from '../character/achievements.js';

const stagesSchema = z.array(z.object({
  title:z.string().trim().min(1).max(100),
  conditions:z.array(z.string().trim().min(1).max(500)).min(1).max(8),
}).strict()).min(1).max(6);
const daySchema = z.string().date();
const encounterId = z.object({ id:z.string().uuid() });
const victoryError = () => new ConflictError('BOSS_INCOMPLETE', 'Nejdřív dolož splnění všech podmínek vítězství.');
const standaloneXp = { NORMAL:10, HARD:15, EPIC:20 };

function view(row: typeof huntEncounters.$inferSelect): BossEncounter {
  const {id, day, slot, defeatedAt, awardedXp} = row;
  return { id, day, slot, target:row.target as HuntTarget, stages:row.stages as BossStage[],
    completedSteps:row.completedSteps as string[], defeatedAt:defeatedAt?.toISOString() ?? null, awardedXp };
}

const encounterRoutes: FastifyPluginAsync = async app => {
  app.addHook('onRequest', async (_request, reply) => { reply.header('Cache-Control', 'no-store'); });
  app.addHook('preHandler', app.authenticate);

  app.get('/', async request => {
    const userId = request.user!.id;
    const {day} = z.object({day:daySchema}).parse(request.query);
    const rows = await app.db.select().from(huntEncounters).where(and(eq(huntEncounters.userId, userId),eq(huntEncounters.day, day)));
    return rows.map(view);
  });

  app.get('/victories', async request => {
    const rows = await app.db.select().from(huntEncounters).where(and(eq(huntEncounters.userId, request.user!.id),
      isNotNull(huntEncounters.defeatedAt))).orderBy(desc(huntEncounters.defeatedAt)).limit(100);
    return rows.map(view);
  });

  app.post('/', async request => {
    const userId = request.user!.id;
    const {day, slot, revision, stages} = z.object({day:daySchema, slot:z.enum(huntSlots),
      revision:z.number().int().positive(), stages:stagesSchema}).strict().parse(request.body);
    if (day > calendarDay(new Date(), await timeZoneForUser(app.db, userId))) throw new ValidationError('Vyber dnešní nebo dřívější plán.');
    return app.db.transaction(async tx => {
      // Morning writes acquire the same owner lock. The copied target and its revision must agree.
      await tx.select({id:users.id}).from(users).where(eq(users.id, userId)).for('update');
      const filter = and(eq(huntEncounters.userId, userId), eq(huntEncounters.day, day), eq(huntEncounters.slot, slot));
      const [existing] = await tx.select().from(huntEncounters).where(filter);
      if (existing) return view(existing);
      const [morning] = await tx.select().from(dailyHuntSections).where(and(eq(dailyHuntSections.userId, userId),
        eq(dailyHuntSections.day, day), eq(dailyHuntSections.section, 'morning')));
      if (morning?.revision !== revision) throw new ConflictError('HUNT_CHANGED', 'Ranní plán se změnil. Znovu načti jeho uloženou verzi.');
      const target = (morning.body as MorningVision)[slot];
      if (!target) throw new NotFoundError('HUNT_TARGET_MISSING', 'Protivník v uloženém plánu chybí.');
      const [row] = await tx.insert(huntEncounters).values({userId, day, slot, target, stages, completedSteps:[]}).returning();
      return view(row);
    });
  });

  app.put('/:id/step', async request => {
    const {id} = encounterId.parse(request.params);
    const {stage, step} = z.object({stage:z.number().int().nonnegative(), step:z.number().int().nonnegative()}).strict().parse(request.body);
    return app.db.transaction(async tx => {
      const filter = and(eq(huntEncounters.id, id), eq(huntEncounters.userId, request.user!.id));
      const [row] = await tx.select().from(huntEncounters).where(filter).for('update');
      if (!row) throw new NotFoundError('BOSS_MISSING', 'Střet nebyl nalezen.');
      const encounter = view(row);
      const key = `${stage}:${step}`;
      if (encounter.completedSteps.includes(key)) return encounter;
      if (!encounter.stages[stage]?.conditions[step]) throw new ValidationError('Podmínka střetu neexistuje.');
      if (stage !== bossProgress(encounter.stages, encounter.completedSteps).currentStage) {
        throw new ConflictError('BOSS_STAGE_LOCKED', 'Dokonči aktuální fázi.');
      }
      const [next] = await tx.update(huntEncounters).set({completedSteps:[...encounter.completedSteps, key]}).where(filter).returning();
      return view(next);
    });
  });

  app.post('/:id/victory', async request => {
    const {id} = encounterId.parse(request.params);
    const userId = request.user!.id;
    const result = await app.db.transaction(async tx => {
      await tx.select({id:users.id}).from(users).where(eq(users.id, userId)).for('update');
      const filter = and(eq(huntEncounters.id, id), eq(huntEncounters.userId, userId));
      const [row] = await tx.select().from(huntEncounters).where(filter).for('update');
      if (!row) throw new NotFoundError('BOSS_MISSING', 'Střet nebyl nalezen.');
      const encounter = view(row);
      if (encounter.defeatedAt) return { encounter, newVictory:false, firstVictory:false };
      if (!bossProgress(encounter.stages, encounter.completedSteps).complete) throw victoryError();
      const {questId, arenaId, difficulty} = encounter.target;
      const [previousVictory] = await tx.select({id:huntEncounters.id}).from(huntEncounters)
        .where(and(eq(huntEncounters.userId,userId),isNotNull(huntEncounters.defeatedAt))).limit(1);
      let awardedXp = 0;
      const defeatedAt = new Date();
      if (questId) {
        const [completed] = await tx.select({id:questCompletions.id}).from(questCompletions)
          .where(and(eq(questCompletions.questId, questId),eq(questCompletions.userId, userId)));
        if (!completed) throw new ConflictError('BOSS_QUEST_OPEN', 'Nejdřív dokonči navázaný quest.');
      } else {
        const [character] = await tx.select({id:characters.id}).from(characters).where(eq(characters.userId, userId));
        if (!character) throw new ConflictError('BOSS_NEEDS_CHARACTER', 'Před potvrzením vítězství vytvoř postavu.');
        awardedXp = standaloneXp[difficulty];
        await tx.insert(xpTransactions).values({userId, characterId:character.id, arenaId,
          amount:awardedXp, sourceType:'HUNT_BOSS', sourceId:id, createdAt:defeatedAt});
      }
      const [next] = await tx.update(huntEncounters).set({defeatedAt, awardedXp}).where(filter).returning();
      return {encounter:view(next), newVictory:true, firstVictory:!previousVictory};
    });
    if (result.newVictory) await evaluatePersonalAchievements(app,userId);
    return result;
  });
};

export default encounterRoutes;
