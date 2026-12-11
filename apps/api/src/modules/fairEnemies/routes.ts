import { FastifyPluginAsync } from 'fastify';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { ownsQuest, todayForUser } from '../campaign/day.js';
import {
  fairEnemies,
  characters,
  xpTransactions,
} from '../../../../../packages/db/src/schema';

const enemySchema = z.object({
  name: z.string().trim().min(1).max(120),
  action: z.string().trim().min(1).max(240).optional(),
  questId: z.string().uuid().optional(),
  difficulty: z.enum(['NORMAL', 'HARD', 'EPIC']).default('NORMAL'),
  primaryAttribute: z.string().trim().min(1).max(64).optional(),
  xpReward: z.number().int().min(0).max(2_147_483_647).default(0),
}).strict();

const fairRoutes: FastifyPluginAsync = async (app) => {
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
            eq(fairEnemies.entryDate, today),
          ),
        )
        .limit(1);

      return reply.send(row[0] ?? null);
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
      if (enemy.questId && !await ownsQuest(app.db, userId, enemy.questId)) {
        return reply.code(404).send({ error: { code: 'QUEST_NOT_FOUND', message: 'Vybraný quest nebyl nalezen.' } });
      }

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

      const [created] = await app.db.insert(fairEnemies)
        .values({ ...enemy, userId, characterId: character[0].id, entryDate: today })
        .onConflictDoNothing({ target: [fairEnemies.characterId, fairEnemies.entryDate] })
        .returning();
      if (created) return reply.code(201).send(created);

      const [existing] = await app.db.select().from(fairEnemies)
        .where(and(eq(fairEnemies.userId, userId), eq(fairEnemies.characterId, character[0].id), eq(fairEnemies.entryDate, today)));
      return reply.code(200).send(existing);
    },
  );

  app.post(
    '/:id/defeat',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const params = request.params as { id: string };
      const userId = request.user!.id;

      const result = await app.db.transaction(async (tx) => {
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
          };
        }

        if (enemy.status === 'ABANDONED') {
          return {
            kind: 'ABANDONED' as const,
          };
        }

        await tx
          .update(fairEnemies)
          .set({
            status: 'DEFEATED',
            completedAt: new Date(),
          })
          .where(
            and(
              eq(fairEnemies.id, params.id),
              eq(fairEnemies.userId, userId),
            ),
          );

        const existingXp = await tx
          .select()
          .from(xpTransactions)
          .where(
            and(
              eq(xpTransactions.sourceType, 'FAIR_ENEMY'),
              eq(xpTransactions.sourceId, params.id),
            ),
          )
          .limit(1);

        if (existingXp.length === 0 && enemy.xpReward > 0) {
          await tx.insert(xpTransactions).values({
            userId,
            characterId: enemy.characterId,
            amount: enemy.xpReward,
            sourceType: 'FAIR_ENEMY',
            sourceId: params.id,
          });
        }

        const updated = await tx
          .select()
          .from(fairEnemies)
          .where(
            and(
              eq(fairEnemies.id, params.id),
              eq(fairEnemies.userId, userId),
            ),
          )
          .limit(1);

        return {
          kind: 'DEFEATED' as const,
          enemy: updated[0],
        };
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

      return reply.code(200).send(result.enemy);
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
      return reply.send(updated[0]);
    },
  );
};

export default fairRoutes;
