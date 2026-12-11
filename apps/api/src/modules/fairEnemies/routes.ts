import { FastifyPluginAsync } from 'fastify';
import { and, eq, ne } from 'drizzle-orm';
import { z } from 'zod';
import { todayForUser } from '../campaign/day.js';
import { creditedQuest, defeatLockedOpponent } from './rewards.js';
import { ConflictError, NotFoundError } from '../../shared/errors/http.js';
import {
  fairEnemies,
  characters,
  questCompletions,
  quests,
} from '../../../../../packages/db/src/schema';

const enemySchema = z.object({
  name: z.string().trim().min(1).max(120),
  action: z.string().trim().min(1).max(240).optional(),
  questId: z.string().uuid().optional(),
  difficulty: z.enum(['NORMAL', 'HARD', 'EPIC']).default('NORMAL'),
  primaryAttribute: z.string().trim().min(1).max(64).optional(),
  xpReward: z.number().int().min(0).max(10000).default(0),
}).strict();

function opponentView(enemy: typeof fairEnemies.$inferSelect) {
  const { id, userId, characterId, entryDate, name, difficulty, primaryAttribute, questId, action, xpReward, status, createdAt, completedAt } = enemy;
  return { id, userId, characterId, entryDate, name, difficulty, primaryAttribute, questId, action, xpReward, status, createdAt, completedAt };
}

const fairRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', async (_request, reply) => { reply.header('Cache-Control', 'no-store'); });
  app.get(
    '/today',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const userId = request.user!.id;

      const character = await app.db
        .select()
        .from(characters)
        .where(eq(characters.userId, userId))
        .limit(1);

      if (character.length === 0) {
        return reply.send(null);
      }

      const today = await todayForUser(app.db, userId);

      const row = await app.db
        .select()
        .from(fairEnemies)
        .where(
          and(
            eq(fairEnemies.characterId, character[0].id),
            eq(fairEnemies.userId, userId),
            eq(fairEnemies.entryDate, today),
          ),
        )
        .limit(1);

      return reply.send(row[0] ? opponentView(row[0]) : null);
    },
  );

  app.post(
    '/today',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const userId = request.user!.id;
      const parsed = enemySchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: { code: 'INVALID_OPPONENT', message: 'Zkontrolujte překážku a zvolenou akci.' } });
      }
      const enemy = parsed.data;
      const character = await app.db
        .select()
        .from(characters)
        .where(eq(characters.userId, userId))
        .limit(1);

      if (character.length === 0) {
        return reply.code(400).send({
          error: {
            code: 'NO_CHARACTER',
          },
        });
      }

      const today = await todayForUser(app.db, userId);
      const characterId = character[0].id;
      const result = await app.db.transaction(async (tx) => {
        const day = and(eq(fairEnemies.userId, userId), eq(fairEnemies.characterId, characterId), eq(fairEnemies.entryDate, today));
        if (enemy.questId) {
          const [quest] = await tx.select({ status: quests.status }).from(quests).where(and(
            eq(quests.id, enemy.questId), eq(quests.userId, userId),
          )).for('update');
          if (!quest) throw new NotFoundError('QUEST_NOT_FOUND', 'Vybraný quest nebyl nalezen.');
          const [todayEnemy] = await tx.select().from(fairEnemies).where(day);
          if (todayEnemy) return { status: 200, enemy: todayEnemy };
          if (quest.status !== 'ACTIVE') throw new ConflictError('QUEST_NOT_ACTIVE', 'Propojte aktivní quest.');
          const [linked] = await tx.select({ id: fairEnemies.id }).from(fairEnemies).where(and(
            eq(fairEnemies.userId, userId), eq(fairEnemies.questId, enemy.questId), ne(fairEnemies.status, 'ABANDONED'),
          )).limit(1);
          if (linked) throw new ConflictError('QUEST_ALREADY_LINKED', 'Tento quest už má protivníka.');
        }
        const [created] = await tx.insert(fairEnemies).values({ ...enemy, userId, characterId, entryDate: today })
          .onConflictDoNothing({ target: [fairEnemies.characterId, fairEnemies.entryDate] }).returning();
        if (created) return { status: 201, enemy: created };
        const [existing] = await tx.select().from(fairEnemies).where(day);
        return { status: 200, enemy: existing };
      });
      return reply.code(result.status).send(opponentView(result.enemy));
    },
  );

  app.post(
    '/:id/defeat',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const params = request.params as { id: string };
      const userId = request.user!.id;

      const result = await app.db.transaction(async (tx) => {
        const [linked] = await tx.select({ questId: fairEnemies.questId }).from(fairEnemies)
          .where(and(eq(fairEnemies.id, params.id), eq(fairEnemies.userId, userId)));
        if (linked?.questId) {
          await tx.select({ id: quests.id }).from(quests)
            .where(and(eq(quests.id, linked.questId), eq(quests.userId, userId))).for('update');
        }
        const row = await tx
          .select()
          .from(fairEnemies)
          .where(
            and(
              eq(fairEnemies.id, params.id),
              eq(fairEnemies.userId, userId),
            ),
          )
          .limit(1).for('update');

        if (row.length === 0) {
          return {
            kind: 'NOT_FOUND' as const,
          };
        }

        const enemy = row[0];

        if (enemy.status === 'DEFEATED') {
          return {
            kind: 'DEFEATED' as const,
            enemy,
            newlyDefeated: false,
            xp: 0,
          };
        }

        if (enemy.status === 'ABANDONED') {
          return {
            kind: 'ABANDONED' as const,
          };
        }

        if (enemy.questId) {
          const [completion] = await tx.select({ id: questCompletions.id }).from(questCompletions)
            .where(and(eq(questCompletions.questId, enemy.questId), eq(questCompletions.userId, userId)));
          if (!completion) return { kind: 'QUEST_PENDING' as const };
          if (await creditedQuest(tx, userId, enemy.questId)) return { kind: 'QUEST_USED' as const };
        }
        return { kind: 'DEFEATED' as const, newlyDefeated: true, ...await defeatLockedOpponent(tx, enemy, new Date()) };
      });

      if (result.kind === 'NOT_FOUND') {
        return reply.code(404).send({
          error: {
            code: 'NOT_FOUND',
          },
        });
      }

      if (result.kind === 'ABANDONED') {
        return reply.code(400).send({
          error: {
            code: 'ALREADY_ABANDONED',
          },
        });
      }

      if (result.kind === 'QUEST_PENDING') {
        return reply.code(409).send({ error: { code: 'QUEST_PENDING', message: 'Nejdřív dokončete spojený quest.' } });
      }
      if (result.kind === 'QUEST_USED') {
        return reply.code(409).send({ error: { code: 'QUEST_USED', message: 'Za tento quest už byl protivník poražen.' } });
      }

      return reply.code(200).send({ ...opponentView(result.enemy), newlyDefeated: result.newlyDefeated, xp: result.xp });
    },
  );

  app.post(
    '/:id/abandon',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const params = request.params as { id: string };
      const userId = request.user!.id;

      const row = await app.db
        .select()
        .from(fairEnemies)
        .where(
          and(
            eq(fairEnemies.id, params.id),
            eq(fairEnemies.userId, userId),
          ),
        )
        .limit(1);

      if (row.length === 0) {
        return reply.code(404).send({
          error: {
            code: 'NOT_FOUND',
          },
        });
      }

      if (row[0].status !== 'ACTIVE') {
        return reply.code(400).send({
          error: {
            code: 'CANNOT_ABANDON',
          },
        });
      }

      const updated = await app.db
        .update(fairEnemies)
        .set({
          status: 'ABANDONED',
          completedAt: new Date(),
        })
        .where(
          and(
            eq(fairEnemies.id, params.id),
            eq(fairEnemies.userId, userId),
            eq(fairEnemies.status, 'ACTIVE'),
          ),
        )
        .returning();

      if (!updated[0]) return reply.code(400).send({ error: { code: 'CANNOT_ABANDON' } });
      return reply.send(opponentView(updated[0]));
    },
  );
};

export default fairRoutes;
