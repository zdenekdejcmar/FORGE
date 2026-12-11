import { drizzle } from 'drizzle-orm/node-postgres';
import { Client } from 'pg';
import { eq } from 'drizzle-orm';
import { defaultDatabaseUrl, forgeEnvironment } from './environment.js';
import { characters } from './schema.js';
import { restorePersonalWorld } from './personal-world.js';

async function main() {
  if (!process.argv.includes('--apply-asiru')) throw new Error('Use --apply-asiru against the verified personal database.');
  const client = new Client({ connectionString: forgeEnvironment().DATABASE_URL ?? defaultDatabaseUrl });
  await client.connect();
  try {
    const db = drizzle(client);
    const rows = await db.select({ id: characters.userId }).from(characters).where(eq(characters.name, 'Asiru')).limit(2);
    if (rows.length !== 1) throw new Error('Expected exactly one character named Asiru.');
    console.log(await restorePersonalWorld(db, rows[0].id, true));
  } finally { await client.end(); }
}
void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Personal world initialization failed.');
  process.exitCode = 1;
});
