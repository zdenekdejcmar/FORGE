import type { FastifyInstance } from 'fastify';
import { and, eq } from 'drizzle-orm';
import { fairEnemies, xpTransactions } from '../../../../../packages/db/src/schema.js';

type Transaction = Parameters<Parameters<FastifyInstance['db']['transaction']>[0]>[0];

export async function creditedQuest(tx: Transaction, userId: string, questId: string) {
  const [used] = await tx.select({ id: fairEnemies.id }).from(fairEnemies).where(and(
    eq(fairEnemies.userId, userId), eq(fairEnemies.questId, questId), eq(fairEnemies.status, 'DEFEATED'),
  )).limit(1);
  return Boolean(used);
}

export async function defeatLockedOpponent(tx: Transaction, enemy: typeof fairEnemies.$inferSelect, completedAt: Date) {
  const [updated] = await tx.update(fairEnemies).set({ status: 'DEFEATED', completedAt })
    .where(and(eq(fairEnemies.id, enemy.id), eq(fairEnemies.userId, enemy.userId), eq(fairEnemies.status, 'ACTIVE')))
    .returning();
  if (!updated) return { enemy, xp: 0 };
  const [existing] = await tx.select({ id: xpTransactions.id }).from(xpTransactions)
    .where(and(eq(xpTransactions.sourceType, 'FAIR_ENEMY'), eq(xpTransactions.sourceId, enemy.id)));
  if (existing || enemy.xpReward <= 0) return { enemy: updated, xp: 0 };
  await tx.insert(xpTransactions).values({
    userId: enemy.userId, characterId: enemy.characterId, amount: enemy.xpReward,
    sourceType: 'FAIR_ENEMY', sourceId: enemy.id,
  });
  return { enemy: updated, xp: enemy.xpReward };
}
