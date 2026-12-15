import type { FastifyPluginAsync } from 'fastify';
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { presetTalents, talentBranches, type TalentConstellationView, type TalentEvidence } from '@forge/domain';
import { questCompletions, realmEntries, talentDefinitions, talentEvidence } from '../../../../../packages/db/src/schema.js';
import { ConflictError, NotFoundError } from '../../shared/errors/http.js';
import { todayForUser } from '../campaign/day.js';

const uuid = z.string().uuid().transform((value) => value.toLowerCase());
const identity = z.object({ id:uuid });
const branch = z.enum(talentBranches);
const customTalent = z.object({ name:z.string().trim().min(2).max(100), branch }).strict();
const proofInput = z.object({ talentId:z.string().min(1).max(40).transform((value) => value.toLowerCase()), summary:z.string().trim().min(1).max(1000),
  questId:uuid.nullable() }).strict();
const builtin = new Set(presetTalents.map(({id}) => id));

function proof(row: typeof talentEvidence.$inferSelect): TalentEvidence {
  return { id:row.id, talentId:row.talentId, day:row.day, summary:row.summary, confirmed:true,
    source:row.questId ? 'quest' : 'manual', questId:row.questId ?? undefined };
}

const talentRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', async (_request, reply) => { reply.header('Cache-Control', 'no-store'); });
  app.addHook('preHandler', app.authenticate);

  app.get('/', async (request): Promise<TalentConstellationView> => {
    const userId = request.user!.id;
    const [custom, recorded, career] = await Promise.all([
      app.db.select().from(talentDefinitions).where(eq(talentDefinitions.userId, userId)),
      app.db.select().from(talentEvidence).where(eq(talentEvidence.userId, userId)),
      app.db.select({id:realmEntries.id, day:realmEntries.entryDate, kind:realmEntries.kind,
        title:realmEntries.title, values:realmEntries.values}).from(realmEntries)
        .where(and(eq(realmEntries.userId,userId), eq(realmEntries.realm,'developer'), isNull(realmEntries.deletedAt),
          inArray(realmEntries.kind,['output','milestone']))).orderBy(desc(realmEntries.entryDate)),
    ]);
    const evidence = recorded.map(proof);
    for (const item of career) {
      const {skill, status, evidence:note, next} = item.values;
      if (typeof skill !== 'string' || !builtin.has(skill) || typeof note !== 'string' || !note.trim()) continue;
      evidence.push({id:item.id,talentId:skill,day:item.day,summary:item.title,note,next:typeof next === 'string' ? next : undefined,
        source:'career', confirmed:item.kind === 'output' || status === 'reported'});
    }
    return {
      definitions:[...presetTalents, ...custom.map(({id,name,branch: value}) => ({id,name,branch:branch.parse(value),requires:[]}))],
      evidence:evidence.sort((left,right) => right.day.localeCompare(left.day) || left.id.localeCompare(right.id)),
    };
  });

  app.put('/definitions/:id', async (request, reply) => {
    const { id } = identity.parse(request.params);
    const userId = request.user!.id;
    const input = customTalent.parse(request.body);
    const [created] = await app.db.insert(talentDefinitions).values({id,userId,...input}).onConflictDoNothing().returning();
    const [saved] = created ? [created] : await app.db.select().from(talentDefinitions)
      .where(and(eq(talentDefinitions.userId,userId),eq(talentDefinitions.id,id)));
    if (!saved || saved.name !== input.name || saved.branch !== input.branch) {
      throw new ConflictError('TALENT_EXISTS','Tento talent už byl uložen.');
    }
    reply.code(created ? 201 : 200).send({id:saved.id,name:saved.name,branch:saved.branch,requires:[]});
  });

  app.put('/evidence/:id', async (request, reply) => {
    const { id } = identity.parse(request.params);
    const userId = request.user!.id;
    const input = proofInput.parse(request.body);
    if (!builtin.has(input.talentId)) {
      const parsed = uuid.safeParse(input.talentId);
      if (!parsed.success) throw new NotFoundError('TALENT_MISSING','Talent se nenašel.');
      const [custom] = await app.db.select({id:talentDefinitions.id}).from(talentDefinitions)
        .where(and(eq(talentDefinitions.userId,userId),eq(talentDefinitions.id,parsed.data)));
      if (!custom) throw new NotFoundError('TALENT_MISSING','Talent se nenašel.');
    }
    if (input.questId) {
      const [completed] = await app.db.select({id:questCompletions.id}).from(questCompletions)
        .where(and(eq(questCompletions.userId,userId),eq(questCompletions.questId,input.questId)));
      if (!completed) throw new ConflictError('QUEST_REQUIRED','Přiřazený quest musí být dokončený.');
    }
    const day = await todayForUser(app.db,userId);
    const [created] = await app.db.insert(talentEvidence).values({id,userId,day,...input}).onConflictDoNothing().returning();
    const [saved] = created ? [created] : await app.db.select().from(talentEvidence)
      .where(and(eq(talentEvidence.userId,userId),eq(talentEvidence.id,id)));
    if (!saved || saved.talentId !== input.talentId || saved.summary !== input.summary || saved.questId !== input.questId) {
      throw new ConflictError('EVIDENCE_EXISTS','Tento doklad nebo quest už byl zaznamenán.');
    }
    reply.code(created ? 201 : 200).send(proof(saved));
  });
};

export default talentRoutes;
