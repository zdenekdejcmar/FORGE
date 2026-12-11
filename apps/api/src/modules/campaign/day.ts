import type { FastifyInstance } from 'fastify';
import { and, eq } from 'drizzle-orm';
import { campaignSettings, quests } from '../../../../../packages/db/src/schema.js';
import { calendarDay, defaultCampaign } from '../../../../../packages/domain/src/campaign.js';

export async function todayForUser(db: FastifyInstance['db'], userId: string) {
  const [record] = await db.select({ preferences: campaignSettings.preferences })
    .from(campaignSettings).where(eq(campaignSettings.userId, userId));
  const timeZone = (record?.preferences as { timeZone?: string } | undefined)?.timeZone;
  return calendarDay(new Date(), timeZone ?? defaultCampaign.timeZone);
}

export async function ownsQuest(db: FastifyInstance['db'], userId: string, questId: string) {
  const [quest] = await db.select({ id: quests.id }).from(quests)
    .where(and(eq(quests.id, questId), eq(quests.userId, userId)));
  return Boolean(quest);
}
