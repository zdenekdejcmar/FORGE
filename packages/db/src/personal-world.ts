import { eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { arenas, personalTemplates, personalWorldArenas, personalWorlds, users } from './schema.js';

type Kind = typeof personalTemplates.$inferInsert.kind;
const catalog: { realm: string; name: string; aliases: string[]; note?: string; topics: [Kind, string[]][] }[] = [
  { realm: 'mystic', name: 'Mystic', aliases: ['Mystic Sanctuary'], topics: [
    ['routine', ['Meditace', 'Duchovní reflexe', 'Vděčnost', 'Vědomá sexuální disciplína']],
    ['project', ['Gnostická studia', 'Snový deník', 'Lucidní snění']],
    ['quest', ['Připomenout soukromý závazek 1-1']],
  ] },
  { realm: 'warrior', name: 'Warrior', aliases: ['Hall of Strength', 'Powerlifting'], topics: [
    ['project', ['Powerlifting']], ['quest', ['Bench press', 'Squat', 'Deadlift', 'Silový trénink', 'Gym s Jamesem', 'Plavárna', 'Pára a regenerace']],
    ['routine', ['Kvalitní výživa', 'Zaznamenat tělesnou hmotnost']],
  ] },
  { realm: 'developer', name: 'Developer', aliases: ['Arcane Workshop', 'Development'], note: 'Používej vlastní nebo syntetické příklady.',
    topics: [['project', ['Profesní růst směrem k vývoji', 'FORGE']],
      ['quest', ['REST API', 'API integrace', 'OAuth', 'Webhooky', 'TypeScript', 'React', 'Fastify', 'PostgreSQL', 'Testování',
        'Automatizace', 'Claude Code', 'Codex', 'Git a GitHub', 'FORGE · Product design', 'FORGE · Feature development',
        'FORGE · Bug fixing', 'FORGE · Playtest', 'FORGE · Release', 'FORGE · Dokumentace', 'FORGE · Learning']]] },
  { realm: 'rockstar', name: 'Rockstar', aliases: ['Crimson Stage', 'ASIRU'], topics: [
    ['project', ['ASIRU', 'Rockstar Arc', 'YouTube EN', 'YouTube CZ', 'Instagram', 'Discord', 'Hudební tvorba', 'Obsahové projekty']],
    ['quest', ['Sepsat námět na video', 'Komunikace s publikem']],
  ] },
  { realm: 'sovereign', name: 'Sovereign', aliases: ['Emerald Citadel'], topics: [
    ['project', ['Finanční stabilita', 'Rozpočet', 'Finanční rezerva', 'Bydlení', 'Samostatnost', 'Freelance', 'Upwork', 'Kariérní příležitosti']],
  ] },
  { realm: 'discipline', name: 'Discipline', aliases: ['Obsidian Monastery'], topics: [
    ['routine', ['Spánek', 'Hygiena', 'Grooming', 'Pořádek', 'Kvalitní stravování', 'Denní režim', 'Večerní reflexe']],
  ] },
];
const slug = (value: string) => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export async function restorePersonalWorld<T extends Record<string, unknown>>(db: NodePgDatabase<T>, userId: string, initialize = false) {
  return db.transaction(async (tx) => {
    await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for('update');
    if (initialize) await tx.insert(personalWorlds).values({ userId }).onConflictDoNothing();
    const [enabled] = await tx.select().from(personalWorlds).where(eq(personalWorlds.userId, userId));
    if (!enabled) return null;
    const existing = await tx.select().from(arenas).where(eq(arenas.userId, userId));
    const assigned = await tx.select().from(personalWorldArenas).where(eq(personalWorldArenas.userId,userId));
    let arenasAdded = 0;
    let templatesAdded = 0;
    for (const { realm, name, aliases, note, topics } of catalog) {
      const compatible = [realm, ...aliases.map(slug)];
      const matches = existing.filter((arena) => compatible.includes(slug(arena.slug)) || compatible.includes(slug(arena.name)));
      const saved = assigned.find((item) => item.realm === realm);
      let arena = saved ? existing.find((item) => item.id === saved.arenaId && !item.deletedAt) : matches.find((item) => !item.deletedAt);
      if (!saved && !arena && matches.length === 0) {
        [arena] = await tx.insert(arenas).values({ userId, slug: realm, name }).returning();
        arenasAdded++;
      }
      if (!saved) await tx.insert(personalWorldArenas).values({userId,realm,arenaId:arena?.id ?? matches[0]?.id ?? null});
      const entries = topics.flatMap(([kind, titles]) => titles.map((title) => ({
        userId, key: realm + '-' + slug(title), arenaId: arena?.id, realm, title, note, kind,
      })));
      const added = await tx.insert(personalTemplates).values(entries).onConflictDoNothing().returning({ key: personalTemplates.key });
      templatesAdded += added.length;
    }
    return { arenasAdded, templatesAdded };
  });
}
