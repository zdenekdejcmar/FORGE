import { isDeepStrictEqual } from 'node:util';
import type { FastifyPluginAsync } from 'fastify';
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { arenas, campaignProjects, questCompletions, quests } from '../../../../../packages/db/src/schema.js';
import type { ProjectCampaign } from '../../../../../packages/domain/src/campaign.js';
import { ConflictError, NotFoundError, ValidationError } from '../../shared/errors/http.js';
import { todayForUser } from './day.js';

const uuid = z.string().uuid();
const references = z.array(uuid).max(12).refine((ids) => new Set(ids).size === ids.length);
const name = z.string().trim().min(1).max(120);
const campaignPlan = z.object({
  name,
  story: z.string().trim().max(2000),
  goal: z.string().trim().min(1).max(500),
  startsOn: z.string().date(),
  targetOn: z.string().date().or(z.literal('')),
  reward: z.string().trim().max(200),
  arenaIds: references,
  chapters: z.array(z.object({
    name,
    milestone: z.string().trim().min(1).max(500),
    questIds: references,
  }).strict()).min(1).max(12),
}).strict().refine(({ targetOn, startsOn }) => !targetOn || targetOn >= startsOn);

function view(row: typeof campaignProjects.$inferSelect): ProjectCampaign {
  return { ...campaignPlan.parse(row.plan), id: row.id, confirmed: row.confirmed, completedAt: row.completedAt?.toISOString() ?? null };
}

const projectRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', async (_request, reply) => { reply.header('Cache-Control', 'no-store'); });
  app.addHook('preHandler', app.authenticate);

  app.get('/', async (request) => {
    const rows = await app.db.select().from(campaignProjects).where(eq(campaignProjects.userId, request.user!.id))
      .orderBy(desc(campaignProjects.createdAt), desc(campaignProjects.id));
    return rows.map(view);
  });

  app.put('/:id', async (request, reply) => {
    const { id } = z.object({ id: uuid }).parse(request.params);
    const plan = campaignPlan.parse(request.body);
    const userId = request.user!.id;
    const filter = and(eq(campaignProjects.userId, userId), eq(campaignProjects.id, id));
    const result = await app.db.transaction(async (tx) => {
      const [existing] = await tx.select().from(campaignProjects).where(filter);
      if (existing) {
        if (!isDeepStrictEqual(existing.plan, plan)) throw new ConflictError('CAMPAIGN_EXISTS', 'Tato kampaň už byla uložena.');
        return { status: 200, project: view(existing) };
      }
      if (plan.arenaIds.length) {
        const owned = await tx.select({ id: arenas.id }).from(arenas)
          .where(and(eq(arenas.userId, userId), inArray(arenas.id, plan.arenaIds), isNull(arenas.deletedAt))).for('share');
        if (owned.length !== plan.arenaIds.length) throw new ValidationError('Vyber vlastní aktivní arény.');
      }
      const ids = [...new Set(plan.chapters.flatMap((chapter) => chapter.questIds))];
      if (ids.length) {
        const owned = await tx.select({ id: quests.id }).from(quests).where(and(eq(quests.userId, userId), inArray(quests.id, ids)));
        if (owned.length !== ids.length) throw new ValidationError('Ke kampani lze přiřadit pouze vlastní questy.');
      }
      const [created] = await tx.insert(campaignProjects).values({ id, userId, plan }).onConflictDoNothing().returning();
      if (created) return { status: 201, project: view(created) };
      const [saved] = await tx.select().from(campaignProjects).where(filter);
      if (!isDeepStrictEqual(saved.plan, plan)) throw new ConflictError('CAMPAIGN_EXISTS', 'Tato kampaň už byla uložena.');
      return { status: 200, project: view(saved) };
    });
    reply.code(result.status).send(result.project);
  });

  app.put('/:id/chapters/:index', async (request) => {
    const { id, index } = z.object({ id: uuid, index: z.coerce.number().int().min(0).max(11) }).parse(request.params);
    const { evidence } = z.object({ evidence: z.string().trim().min(1).max(1000) }).strict().parse(request.body);
    const userId = request.user!.id;
    const today = await todayForUser(app.db, userId);
    return app.db.transaction(async (tx) => {
      const filter = and(eq(campaignProjects.userId, userId), eq(campaignProjects.id, id));
      const [project] = await tx.select().from(campaignProjects).where(filter).for('update');
      if (!project) throw new NotFoundError('CHAPTER_NOT_FOUND', 'Kapitola se nenašla.');
      const plan = campaignPlan.parse(project.plan);
      const chapter = plan.chapters[index];
      if (!chapter) throw new NotFoundError('CHAPTER_NOT_FOUND', 'Kapitola se nenašla.');
      const previous = project.confirmed[index];
      if (previous) {
        if (previous.evidence !== evidence) throw new ConflictError('CHAPTER_CONFIRMED', 'Doložená kapitola je již uzavřená.');
        return view(project);
      }
      if (today < plan.startsOn || (index > 0 && !project.confirmed[index - 1])) {
        throw new ConflictError('CHAPTER_LOCKED', 'Kapitola se otevře po začátku kampaně a uzavření předchozí kapitoly.');
      }
      const goals = chapter.questIds;
      if (goals.length) {
        const proven = await tx.select({ id: questCompletions.id }).from(questCompletions)
          .where(and(eq(questCompletions.userId, userId), inArray(questCompletions.questId, goals)));
        if (proven.length !== goals.length) throw new ConflictError('QUESTS_REQUIRED', 'Nejdřív dokonči přiřazené questy.');
      }
      const now = new Date();
      const confirmed = { ...project.confirmed, [index]: { evidence, confirmedAt: now.toISOString() } };
      const [saved] = await tx.update(campaignProjects).set({
        confirmed,
        completedAt: index === plan.chapters.length - 1 ? now : null,
      }).where(filter).returning();
      return view(saved);
    });
  });
};

export default projectRoutes;
