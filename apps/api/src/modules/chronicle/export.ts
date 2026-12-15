import type { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { z } from 'zod';
import {
  arenas, attributes, campaignProjects, campaignSettings, characterEquipment, characterEras, characters, dailyCheckins, dailyHuntSections, fairEnemies, journalEntries,
  mysticAchievements, mysticPeriods, personalTemplates, questCompletions, quests, realmEntries, rebirths, talentDefinitions, talentEvidence, users,
  warriorPerformances, warriorRecords, xpTransactions,
} from '../../../../../packages/db/src/schema.js';
import { publicCheckin } from '../daily/routes.js';

function exportAccount(db: FastifyInstance['db'], userId: string, privateData: boolean) {
  return db.transaction(async (tx) => {
    const [profile, settings, arenaRows, questRows, completions, ledger, checkins, performances, records, realms, equipment] = await Promise.all([
      tx.select().from(characters).where(eq(characters.userId, userId)),
      tx.select().from(campaignSettings).where(eq(campaignSettings.userId, userId)),
      tx.select().from(arenas).where(eq(arenas.userId, userId)),
      tx.select().from(quests).where(eq(quests.userId, userId)),
      tx.select().from(questCompletions).where(eq(questCompletions.userId, userId)),
      tx.select().from(xpTransactions).where(eq(xpTransactions.userId, userId)),
      tx.select().from(dailyCheckins).where(eq(dailyCheckins.userId, userId)),
      tx.select().from(warriorPerformances).where(eq(warriorPerformances.userId, userId)),
      tx.select().from(warriorRecords).where(eq(warriorRecords.userId, userId)),
      tx.select().from(realmEntries).where(and(eq(realmEntries.userId, userId), isNull(realmEntries.deletedAt),
        privateData ? undefined : inArray(realmEntries.realm, ['developer', 'rockstar', 'warrior', 'discipline']))),
      tx.select({ slot: characterEquipment.slot, itemId: characterEquipment.itemId }).from(characterEquipment)
        .where(eq(characterEquipment.userId, userId)),
    ]);

    const base = {
      formatVersion: 1,
      exportedAt: new Date().toISOString(),
      includesPrivate: privateData,
      characters: privateData ? profile : profile.map(({ id, name, createdAt }) => ({ id, name, createdAt })),
      arenas: privateData ? arenaRows : arenaRows.map(({ id, name, slug, deletedAt }) => ({ id, name, slug, deletedAt })),
      quests: privateData ? questRows : questRows.map(({ id, arenaId, title, status, type, xpReward, completedAt }) =>
        ({ id, arenaId, title, status, type, xpReward, completedAt })),
      questCompletions: privateData ? completions : completions.map(({ id, questId, completedAt }) => ({ id, questId, completedAt })),
      xp: privateData ? ledger : ledger.map(({ id, arenaId, questId, amount, sourceType, createdAt }) =>
        ({ id, arenaId, questId, amount, sourceType, createdAt })),
      dailyCheckins: privateData ? checkins : checkins.map(publicCheckin),
      warriorPerformances: privateData ? performances : performances.map(({ id, lift, grams, performedOn, baseline }) =>
        ({ id, lift, grams, performedOn, baseline })),
      warriorRecords: privateData ? records : records.map(({ performanceId, lift, grams, performedOn, awardedAt }) =>
        ({ performanceId, lift, grams, performedOn, awardedAt })),
      equipment,
      realmEntries: privateData ? realms : realms.map(({ id, realm, kind, entryDate }) => ({ id, realm, kind, entryDate })),
    };
    if (!privateData) return base;

    const [account, journal, periods, milestones, opponents, rebirthHistory, attributeValues, eras, hunt, templates, campaigns, talents, talentProofs] = await Promise.all([
      tx.select({ id: users.id, email: users.email, createdAt: users.createdAt }).from(users).where(eq(users.id, userId)),
      tx.select().from(journalEntries).where(eq(journalEntries.userId, userId)),
      tx.select().from(mysticPeriods).where(eq(mysticPeriods.userId, userId)),
      tx.select().from(mysticAchievements).where(eq(mysticAchievements.userId, userId)),
      tx.select().from(fairEnemies).where(eq(fairEnemies.userId, userId)),
      tx.select().from(rebirths).where(eq(rebirths.userId, userId)),
      profile.length ? tx.select().from(attributes).where(inArray(attributes.characterId, profile.map(({ id }) => id))) : [],
      tx.select().from(characterEras).where(eq(characterEras.userId, userId)),
      tx.select().from(dailyHuntSections).where(eq(dailyHuntSections.userId, userId)),
      tx.select().from(personalTemplates).where(eq(personalTemplates.userId, userId)),
      tx.select({ id: campaignProjects.id, plan: campaignProjects.plan, confirmed: campaignProjects.confirmed,
        createdAt: campaignProjects.createdAt, completedAt: campaignProjects.completedAt }).from(campaignProjects)
        .where(eq(campaignProjects.userId, userId)),
      tx.select({id:talentDefinitions.id,name:talentDefinitions.name,branch:talentDefinitions.branch}).from(talentDefinitions)
        .where(eq(talentDefinitions.userId,userId)),
      tx.select({id:talentEvidence.id,talentId:talentEvidence.talentId,questId:talentEvidence.questId,
        summary:talentEvidence.summary,day:talentEvidence.day}).from(talentEvidence).where(eq(talentEvidence.userId,userId)),
    ]);
    return { ...base, account: account[0], settings: settings[0]?.preferences ?? null, journal, periods, milestones, opponents,
      rebirths: rebirthHistory, attributes: attributeValues, eras, hunt, templates, campaigns, talents, talentEvidence:talentProofs };
  }, { isolationLevel: 'repeatable read', accessMode: 'read only' });
}

const exportRoutes: FastifyPluginAsync<{ private: boolean }> = async (app, options) => {
  app.addHook('onRequest', async (_request, reply) => { reply.header('Cache-Control', 'no-store'); });
  app.addHook('preHandler', app.authenticate);
  if (options.private) {
    app.post('/export', async (request) => {
      z.object({ includePrivate: z.literal(true) }).strict().parse(request.body);
      return exportAccount(app.db, request.user!.id, true);
    });
  } else {
    app.get('/export', async (request) => exportAccount(app.db, request.user!.id, false));
  }
};

export default exportRoutes;
