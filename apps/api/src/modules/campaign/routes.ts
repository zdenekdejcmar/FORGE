import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { campaignSettings } from '../../../../../packages/db/src/schema.js';
import { DAILY_DOMAINS } from '../../../../../packages/domain/src/index.js';
import { defaultCampaign, themeKeys, type CampaignSettings } from '../../../../../packages/domain/src/campaign.js';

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
  app.get('/life-phase', { preHandler: [app.authenticate] }, async (request) => {
    const [row] = await app.db.select().from(campaignSettings).where(eq(campaignSettings.userId, request.user!.id));
    return row?.preferences ?? defaultCampaign;
  });

  app.put('/life-phase', { preHandler: [app.authenticate] }, async (request, reply) => {
    const parsed = campaignSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: { code: 'INVALID_CAMPAIGN', message: 'Zkontrolujte název, data fáze a nastavení.' } });
    }
    const userId = request.user!.id;
    const preferences = parsed.data;
    const [saved] = await app.db.insert(campaignSettings)
      .values({ userId, preferences })
      .onConflictDoUpdate({ target: campaignSettings.userId, set: { preferences } })
      .returning();
    return saved.preferences;
  });
};

export default campaignRoutes;
