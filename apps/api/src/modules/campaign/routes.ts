import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { and, desc, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import { campaignProjects, campaignSettings, characterEras, characters, users } from '../../../../../packages/db/src/schema.js';
import { DAILY_DOMAINS } from '../../../../../packages/domain/src/index.js';
import { azurePhase, calendarDay, defaultCampaign, phaseTimeZone, themeKeys, type CampaignSettings, type CampaignView } from '../../../../../packages/domain/src/campaign.js';
import { ConflictError, NotFoundError, ValidationError } from '../../shared/errors/http.js';
import { todayForUser } from './day.js';

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
});
const timeZone = z.string().min(1).max(64).refine((value) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
});
const campaignSchema = z.object({
  azureApplied: z.boolean().optional(),
  phase: z.object({ name: z.string().trim().min(1).max(100), startsOn: day, checkpointOn: day.nullable() })
    .strict().refine(({ startsOn, checkpointOn }) => !checkpointOn || checkpointOn >= startsOn).nullable(),
  themeKey: z.enum(themeKeys),
  timeZone,
  hearthstoneEnabled: z.boolean(),
  favoriteDomains: z.array(z.custom<CampaignSettings['favoriteDomains'][number]>((value) =>
    DAILY_DOMAINS.some((domain) => domain === value))).max(DAILY_DOMAINS.length)
    .transform((values) => [...new Set(values)]),
}).strict();

const campaignRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', async (_request, reply) => { reply.header('Cache-Control', 'no-store'); });

  function writeCampaign(userId: string, change: (settings: CampaignView, tx: Parameters<Parameters<typeof app.db.transaction>[0]>[0]) => Promise<CampaignView>) {
    return app.db.transaction(async (tx) => {
      await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for('update');
      const [row] = await tx.select().from(campaignSettings).where(eq(campaignSettings.userId, userId));
      const current = (row?.preferences as CampaignView | undefined) ?? defaultCampaign;
      const next = await change(current, tx);
      if (next !== current) {
        await tx.insert(campaignSettings).values({ userId, preferences: next })
          .onConflictDoUpdate({ target: campaignSettings.userId, set: { preferences: next } });
      }
      return next;
    });
  }

  app.get('/life-phase', { preHandler: [app.authenticate] }, async (request) => {
    const [row] = await app.db.select().from(campaignSettings).where(eq(campaignSettings.userId, request.user!.id));
    return row?.preferences ?? defaultCampaign;
  });

  app.get('/campaign-overview', { preHandler: [app.authenticate] }, async (request) => {
    const userId = request.user!.id;
    const today = await todayForUser(app.db, userId);
    const [summary] = await app.db.select({
      active: sql<number>`count(*) filter (where ${campaignProjects.completedAt} is null
        and ${campaignProjects.plan}->>'startsOn' <= ${today})::int`,
      latestCompletion: sql<string | null>`max(${campaignProjects.completedAt})`,
    }).from(campaignProjects).where(eq(campaignProjects.userId,userId));
    return {active:summary.active, latestCompletion:summary.latestCompletion ? new Date(summary.latestCompletion).toISOString() : null};
  });

  app.put('/life-phase', { preHandler: [app.authenticate] }, async (request, reply) => {
    const parsed = campaignSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: { code: 'INVALID_CAMPAIGN', message: 'Zkontrolujte název, data fáze a nastavení.' } });
    }
    return writeCampaign(request.user!.id, async (current) => {
      const { azureApplied, ...settings } = parsed.data;
      if (azureApplied !== undefined && azureApplied !== Boolean(current.azure)) {
        throw new ConflictError('CAMPAIGN_CHANGED', 'Kampaň se mezitím změnila. Obnov stránku.');
      }
      if (!current.azure) return settings;
      return { ...settings, azure: current.azure };
    });
  });

  app.post('/life-phase/azure', { preHandler: [app.authenticate] }, async (request) => {
    const userId = request.user!.id;
    const { activeEraId, adoptDisplayName } = z.object({
      activeEraId: z.string().uuid().nullable(),
      adoptDisplayName: z.boolean().optional(),
    }).strict().parse(request.body);
    return writeCampaign(userId, async (current, tx) => {
      if (current.azure) return current;
      if (calendarDay(new Date(), phaseTimeZone) < azurePhase.startsOn) {
        throw new ValidationError('Azure Dragon začíná 14. 12. 2026.');
      }
      const [character] = await tx.select({ id: characters.id }).from(characters).where(eq(characters.userId, userId));
      if (!character) throw new NotFoundError('CHARACTER_NOT_FOUND', 'Nejdřív vytvoř postavu.');
      const owner = eq(characterEras.userId, userId);
      const [active] = await tx.select().from(characterEras).where(and(owner, isNull(characterEras.endsOn)));
      if ((active?.id ?? null) !== activeEraId) {
        throw new ConflictError('ERA_CHANGED', 'Éra se změnila. Obnov stránku a zkontroluj náhled.');
      }
      const [previous] = await tx.select({ endsOn: characterEras.endsOn }).from(characterEras)
        .where(and(owner, isNotNull(characterEras.endsOn))).orderBy(desc(characterEras.endsOn)).limit(1);
      if ([previous?.endsOn, active?.startsOn, current.phase?.startsOn].some((date) => date && date > azurePhase.startsOn)) {
        throw new ConflictError('AZURE_DATE_CONFLICT', 'Začátek Azure předchází uložené kapitole. Zkontroluj její datum.');
      }
      const alreadyAzure = active?.name === azurePhase.name && active.startsOn === azurePhase.startsOn;
      if (!alreadyAzure) {
        if (active) {
          await tx.update(characterEras).set({ endsOn: azurePhase.startsOn })
            .where(and(owner, eq(characterEras.id, active.id)));
        }
        await tx.insert(characterEras).values({ userId, name: azurePhase.name, startsOn: azurePhase.startsOn });
      }
      const previousPhase = current.phase?.name === azurePhase.name && current.phase.startsOn === azurePhase.startsOn
        ? null : current.phase;
      if (adoptDisplayName) {
        await tx.update(characters).set({ name: 'ASIRU', updatedAt: new Date() })
          .where(and(eq(characters.userId, userId), eq(characters.id, character.id)));
      }
      return { ...current, phase: azurePhase, themeKey: 'azure-dragon', azure: { previousPhase } };
    });
  });
};

export default campaignRoutes;
