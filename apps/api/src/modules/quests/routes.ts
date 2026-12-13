import { FastifyPluginAsync } from 'fastify';
import { and, desc, eq, sql } from 'drizzle-orm';
import { arenas, characters, fairEnemies, questCompletions, quests, xpTransactions } from '../../../../../packages/db/src/schema';
import { evaluatePersonalAchievements } from '../character/achievements.js';
import { questSchema } from '../../../../../packages/validation/src/index';
import { getXpProgressForLevel } from '../../../../../packages/domain/src/index';
import { ConflictError, NotFoundError, ValidationError } from '../../shared/errors/http.js';
import { creditedQuest, defeatLockedOpponent } from '../fairEnemies/rewards.js';
import { z } from 'zod';

const questRoutes: FastifyPluginAsync = async (app) => {
  app.post('/', { preHandler: [app.authenticate] }, async (request, reply) => {
    const parsed = questSchema.safeParse(request.body);
    if (!parsed.success) throw new ValidationError('Invalid quest payload.');

    const arena = await app.db.select().from(arenas).where(and(eq(arenas.id, parsed.data.arenaId), eq(arenas.userId, request.user!.id))).limit(1);
    if (arena.length === 0) throw new NotFoundError('ARENA_NOT_FOUND', 'Arena not found.');

    const created = await app.db.insert(quests).values({
      userId: request.user!.id,
      arenaId: parsed.data.arenaId,
      title: parsed.data.title,
      description: parsed.data.description || null,
      type: parsed.data.type,
      difficulty: parsed.data.difficulty,
      xpReward: parsed.data.xpReward,
      status: parsed.data.status ?? 'ACTIVE',
      dueAt: parsed.data.dueAt ? new Date(parsed.data.dueAt) : null,
    }).returning();

    reply.code(201).send(created[0]);
  });

  app.get('/', { preHandler: [app.authenticate] }, async (request, reply) => {
    const query = app.db.select().from(quests).where(eq(quests.userId, request.user!.id));
    const rows = await query;
    reply.send(rows);
  });

  app.get('/:id', { preHandler: [app.authenticate] }, async (request, reply) => {
    const params = request.params as { id: string };
    const row = await app.db.select().from(quests).where(and(eq(quests.id, params.id), eq(quests.userId, request.user!.id))).limit(1);
    if (row.length === 0) throw new NotFoundError('QUEST_NOT_FOUND', 'Quest not found.');
    reply.send(row[0]);
  });

  app.patch('/:id', { preHandler: [app.authenticate] }, async (request, reply) => {
    const params = request.params as { id: string };
    const existing = await app.db.select().from(quests).where(and(eq(quests.id, params.id), eq(quests.userId, request.user!.id))).limit(1);
    if (existing.length === 0) throw new NotFoundError('QUEST_NOT_FOUND', 'Quest not found.');

    const parsed = questSchema.partial().safeParse(request.body);
    if (!parsed.success) throw new ValidationError('Invalid quest update payload.');

    if (parsed.data.arenaId) {
      const [arena] = await app.db.select({ id: arenas.id }).from(arenas)
        .where(and(eq(arenas.id, parsed.data.arenaId), eq(arenas.userId, request.user!.id)));
      if (!arena) throw new NotFoundError('ARENA_NOT_FOUND', 'Arena not found.');
    }
    const updateValues: any = { ...parsed.data, updatedAt: new Date() };
    if (parsed.data.dueAt !== undefined) updateValues.dueAt = parsed.data.dueAt ? new Date(parsed.data.dueAt) : null;
    if (parsed.data.status !== undefined) updateValues.status = parsed.data.status;

    const updated = await app.db.update(quests).set(updateValues).where(eq(quests.id, params.id)).returning();
    reply.send(updated[0]);
  });

  app.post('/:id/complete', { preHandler: [app.authenticate] }, async (request) => {
    const { id: questId } = z.object({ id: z.string().uuid() }).parse(request.params);
    const userId = request.user!.id;
    const result = await app.db.transaction(async (tx) => {
      const [quest] = await tx.select().from(quests)
        .where(and(eq(quests.id, questId), eq(quests.userId, userId))).for('update');
      if (!quest) throw new NotFoundError('QUEST_NOT_FOUND', 'Quest not found.');
      if (quest.status === 'COMPLETED' || quest.status === 'ABANDONED') {
        throw new ConflictError('QUEST_ALREADY_COMPLETED', 'This quest has already been completed.');
      }

      const [character] = await tx.select({ id: characters.id }).from(characters).where(eq(characters.userId, userId)).limit(1);
      if (!character) throw new NotFoundError('CHARACTER_NOT_FOUND', 'Character not found.');
      const reward = quest.xpReward;
      const completedAt = new Date();

      const [completion] = await tx.insert(questCompletions).values({ questId, userId, completedAt })
        .onConflictDoNothing({ target: questCompletions.questId }).returning({ id: questCompletions.id });
      if (!completion) throw new ConflictError('QUEST_ALREADY_COMPLETED', 'This quest has already been completed.');
      await tx.update(quests).set({ status: 'COMPLETED', completedAt, updatedAt: completedAt }).where(eq(quests.id, questId));
      await tx.insert(xpTransactions).values({
        userId, characterId: character.id, arenaId: quest.arenaId, questId, amount: reward,
        sourceType: 'QUEST_COMPLETION', sourceId: completion.id,
      });

      const [opponent] = await tx.select().from(fairEnemies).where(and(eq(fairEnemies.userId, userId),
        eq(fairEnemies.questId, questId), eq(fairEnemies.status, 'ACTIVE')))
        .orderBy(desc(fairEnemies.entryDate), fairEnemies.id).limit(1).for('update');
      const victory = opponent && !await creditedQuest(tx, userId, questId)
        ? await defeatLockedOpponent(tx, opponent, completedAt) : undefined;
      const opponentXp = victory?.xp ?? 0;
      const [points] = await tx.select({
        total: sql<number>`COALESCE(SUM(${xpTransactions.amount}), 0)::float8`,
        arena: sql<number>`COALESCE(SUM(${xpTransactions.amount}) FILTER (WHERE ${xpTransactions.arenaId} = ${quest.arenaId}), 0)::float8`,
      }).from(xpTransactions).where(eq(xpTransactions.userId, userId));
      const characterProgress = getXpProgressForLevel(points.total);
      const arenaProgress = getXpProgressForLevel(points.arena);

      return {
        quest: { id: quest.id, status: 'COMPLETED', completedAt },
        reward: { xp: reward, arenaId: quest.arenaId },
        characterProgress: {
          level: characterProgress.level,
          totalXp: characterProgress.totalXp,
          xpIntoLevel: characterProgress.xpIntoLevel,
          xpRemaining: characterProgress.xpRemaining,
          progressPercent: Number(characterProgress.progressPercent.toFixed(2)),
        },
        arenaProgress: {
          level: arenaProgress.level,
          totalXp: arenaProgress.totalXp,
          xpIntoLevel: arenaProgress.xpIntoLevel,
          xpRemaining: arenaProgress.xpRemaining,
          progressPercent: Number(arenaProgress.progressPercent.toFixed(2)),
        },
        levelUp: {
          character: characterProgress.level > getXpProgressForLevel(points.total - reward - opponentXp).level,
          arena: arenaProgress.level > getXpProgressForLevel(points.arena - reward).level,
        },
        completionId: completion.id,
        opponentsDefeated: victory ? 1 : 0,
        opponentXp,
      };
    });
    await evaluatePersonalAchievements(app,userId);
    return result;
  });

  app.post('/:id/abandon', { preHandler: [app.authenticate] }, async (request, reply) => {
    const params = request.params as { id: string };
    const existing = await app.db.select().from(quests).where(and(eq(quests.id, params.id), eq(quests.userId, request.user!.id))).limit(1);
    if (existing.length === 0) throw new NotFoundError('QUEST_NOT_FOUND', 'Quest not found.');
    if (existing[0].status === 'COMPLETED') throw new ConflictError('QUEST_ALREADY_COMPLETED', 'Completed quests cannot be abandoned.');

    const updated = await app.db.update(quests).set({ status: 'ABANDONED', updatedAt: new Date() }).where(eq(quests.id, params.id)).returning();
    reply.send(updated[0]);
  });
};

export default questRoutes;
