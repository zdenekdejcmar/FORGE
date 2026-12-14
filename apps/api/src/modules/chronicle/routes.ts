import type { FastifyPluginAsync } from 'fastify';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { calendarDay } from '../../../../../packages/domain/src/campaign.js';
import { millisecondsPerDay } from '../../../../../packages/domain/src/living-character.js';
import { chronicleKinds, chroniclePeriods, type ChronicleEvent, type ChroniclePage, type SearchResult } from '../../../../../packages/domain/src/chronicle.js';
import { timeZoneForUser } from '../campaign/day.js';

const filters = z.object({
  period: z.enum(chroniclePeriods).default('week'),
  kind: z.enum(chronicleKinds).optional(),
  arenaId: z.string().uuid().optional(),
  eraId: z.string().uuid().optional(),
  offset: z.coerce.number().int().min(0).optional().default(0),
}).strict();

const chronicleRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', async (_request, reply) => { reply.header('Cache-Control', 'no-store'); });
  app.addHook('preHandler', app.authenticate);

  app.get('/', async (request): Promise<ChroniclePage> => {
    const filter = filters.parse(request.query);
    const userId = request.user!.id;
    const zone = await timeZoneForUser(app.db, userId);
    const today = calendarDay(new Date(), zone);
    const weekStart = new Date(Date.parse(today) - 6 * millisecondsPerDay).toISOString().slice(0, 10);
    const start = filter.period === 'today' ? today : filter.period === 'week' ? weekStart : null;
    const result = await app.db.execute<{
      events: ChronicleEvent[];
      summary: ChroniclePage['summary'];
    }>(sql`
      WITH core(id, kind, occurred_at, arena_id, label, detail, amount) AS (
        SELECT id, 'xp', created_at, arena_id, NULL, source_type, amount FROM xp_transactions WHERE user_id = ${userId}
        UNION ALL
        SELECT id, 'quest', COALESCE(completed_at, updated_at, created_at), arena_id, title, status, NULL FROM quests WHERE user_id = ${userId}
        UNION ALL
        SELECT performance_id, 'record', awarded_at, NULL, lift, performed_on::text, grams FROM warrior_records WHERE user_id = ${userId}
        UNION ALL
        SELECT id, 'opponent', completed_at, NULL, NULL, NULL, NULL FROM fair_enemies
          WHERE user_id = ${userId} AND status = 'DEFEATED' AND completed_at IS NOT NULL
        UNION ALL
        SELECT id, 'opponent', defeated_at, NULL, 'Vítězství nad bossem', NULL, NULL FROM hunt_encounters
          WHERE user_id = ${userId} AND defeated_at IS NOT NULL
        UNION ALL
        SELECT id, 'checkin', resolved_at, NULL, NULL, NULL, NULL FROM daily_checkins
          WHERE user_id = ${userId} AND resolved_at IS NOT NULL
        UNION ALL
        SELECT id, 'era', starts_on::timestamp AT TIME ZONE ${zone}, NULL, name, NULL, NULL FROM character_eras
          WHERE user_id = ${userId} AND starts_on IS NOT NULL
      ), timeline AS (
        SELECT core.*, NULL::timestamptz AS recorded_at FROM core
        UNION ALL
        SELECT id, CASE WHEN realm = 'developer' THEN 'career' ELSE 'milestone' END,
          entry_date::timestamp AT TIME ZONE ${zone}, NULL, title, "values"->>'status', NULL, created_at
        FROM realm_entries
        WHERE user_id = ${userId} AND deleted_at IS NULL
          AND ((realm = 'developer' AND kind IN ('output', 'milestone')) OR (realm = 'discipline' AND kind = 'milestone'))
      ), filtered AS (
        SELECT id, kind, occurred_at AS "occurredAt", (occurred_at AT TIME ZONE ${zone})::date::text AS day,
          arena_id AS "arenaId", label, detail, amount, recorded_at AS "recordedAt"
        FROM timeline
        WHERE true
          ${start ? sql`AND (occurred_at AT TIME ZONE ${zone})::date >= ${start}::date` : sql``}
          ${filter.arenaId ? sql`AND arena_id = ${filter.arenaId}` : sql``}
          ${filter.eraId ? sql`AND EXISTS (
            SELECT 1 FROM character_eras e WHERE e.id = ${filter.eraId} AND e.user_id = ${userId} AND e.starts_on IS NOT NULL
              AND (occurred_at AT TIME ZONE ${zone})::date >= e.starts_on
              AND (e.ends_on IS NULL OR (occurred_at AT TIME ZONE ${zone})::date < e.ends_on)
          )` : sql``}
      )
      SELECT COALESCE((
        SELECT jsonb_agg(to_jsonb(page) ORDER BY "occurredAt" DESC, kind, id)
        FROM (
          SELECT * FROM filtered ${filter.kind ? sql`WHERE kind = ${filter.kind}` : sql``}
          ORDER BY "occurredAt" DESC, kind, id LIMIT 51 OFFSET ${filter.offset}
        ) page
      ), '[]'::jsonb) events,
      (SELECT jsonb_build_object(
        'xp', COALESCE(sum(amount) FILTER (WHERE kind = 'xp'), 0),
        'quests', count(*) FILTER (WHERE kind = 'quest' AND detail = 'COMPLETED'),
        'records', count(*) FILTER (WHERE kind = 'record'),
        'checkins', count(*) FILTER (WHERE kind = 'checkin'),
        'opponents', count(*) FILTER (WHERE kind = 'opponent')
      ) FROM filtered) summary
    `);
    const data = result.rows[0];
    return { events: data.events.slice(0, 50), next: data.events.length > 50 ? filter.offset + 50 : null, summary: data.summary, today };
  });

  app.post('/search', async (request) => {
    const { query, screenShare } = z.object({ query: z.string().trim().min(2).max(100),
      screenShare: z.boolean().default(false) }).strict().parse(request.body);
    const userId = request.user!.id;
    const results = await app.db.execute<SearchResult>(sql`
      SELECT id, kind, title, context FROM (
        SELECT id, 'quest' AS kind, title, NULL::text AS context FROM quests WHERE user_id = ${userId}
        UNION ALL
        SELECT id, 'arena', name, NULL FROM arenas WHERE user_id = ${userId} AND deleted_at IS NULL
        UNION ALL
        SELECT id, 'entry', title, realm FROM realm_entries
          WHERE NOT ${screenShare} AND user_id = ${userId} AND deleted_at IS NULL AND realm IN ('developer', 'rockstar')
        UNION ALL
        SELECT performance_id, 'record',
          CASE lift WHEN 'bench' THEN 'Bench press' WHEN 'squat' THEN 'Squat' WHEN 'deadlift' THEN 'Deadlift' END,
          lift FROM warrior_records WHERE user_id = ${userId}
      ) items
      WHERE strpos(lower(title), lower(${query})) > 0
      ORDER BY kind, title, id LIMIT 12
    `);
    return results.rows;
  });
};

export default chronicleRoutes;
