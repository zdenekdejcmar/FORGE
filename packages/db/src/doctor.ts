import net from 'node:net';
import { Client } from 'pg';
import { defaultDatabaseUrl, forgeEnvironment } from './environment.js';

const env = forgeEnvironment();
const databaseUrl = env.DATABASE_URL ?? defaultDatabaseUrl;
const keys = ['DATABASE_URL', 'JWT_SECRET', 'BLIZZARD_CLIENT_ID', 'BLIZZARD_CLIENT_SECRET'] as const;

for (const key of keys) {
  const state = env[key]?.trim() ? 'nastaveno' : 'nenastaveno';
  const inherited = process.env[key] !== undefined ? ' (ze spouštěcího prostředí)' : '';
  console.log(`${key} ${state}${inherited}`);
}

function isListening(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host: '127.0.0.1' });
    const finish = (result: boolean) => { socket.destroy(); resolve(result); };
    socket.setTimeout(1500);
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
    socket.once('timeout', () => finish(false));
  });
}

async function diagnose() {
  const apiPort = Number(env.PORT ?? 3001);
  const webPort = Number(env.FORGE_WEB_PORT ?? 5173);
  if ([apiPort, webPort].some((port) => !Number.isInteger(port) || port < 1 || port > 65535)) {
    console.error('Zkontrolujte PORT a FORGE_WEB_PORT. Očekávají číslo portu od 1 do 65535.');
    process.exitCode = 1;
    return;
  }
  const [api, web] = await Promise.all([isListening(apiPort), isListening(webPort)]);
  console.log(`API port ${apiPort} ${api ? 'naslouchá' : 'nenaslouchá'} · web port ${webPort} ${web ? 'naslouchá' : 'nenaslouchá'}`);

  const client = new Client({ connectionString: databaseUrl, connectionTimeoutMillis: 2500 });
  try {
    await client.connect();
    const { rows: [schema] } = await client.query(`
      select
        to_regclass('public.users') is not null
          and to_regclass('public.characters') is not null
          and to_regclass('public.xp_transactions') is not null as core,
        to_regclass('public.campaign_settings') is not null
          and exists(select 1 from information_schema.columns where table_schema='public' and table_name='daily_checkins' and column_name='quest_id')
          and exists(select 1 from information_schema.columns where table_schema='public' and table_name='fair_enemies' and column_name='action') as campaign,
        to_regclass('public.warrior_performances') is not null
          and to_regclass('public.warrior_records') is not null
          and to_regclass('public.mystic_periods') is not null
          and to_regclass('public.mystic_milestones') is not null as living_character,
        to_regclass('public.realm_entries') is not null as realms,
        to_regclass('public.character_equipment') is not null as equipment,
        to_regclass('public.character_eras') is not null as identity,
        to_regclass('public.realm_connections') is not null as connected_realms,
        to_regclass('public.daily_hunt_sections') is not null and to_regclass('public.personal_world_arenas') is not null as living_world,
        exists(select 1 from pg_constraint where conrelid=to_regclass('public.character_equipment') and conname='character_equipment_kingdom_slot_check') as living_kingdom,
        to_regclass('public.treasury_entries') is not null as treasury,
        (select count(*) = 2 from information_schema.columns where table_schema='public' and table_name='realm_entries'
          and column_name in ('created_at', 'deleted_at')) as realm_history
    `);
    if (!schema.core || !schema.campaign) {
      console.error(schema.core
        ? 'PostgreSQL odpovídá. Na ověřené databázi chybí migrace kampaně. Spusťte pnpm db:migrate --campaign-only.'
        : 'PostgreSQL odpovídá. Ověřte v .env vybranou databázi před spuštěním pnpm db:migrate.');
      process.exitCode = 1;
      return;
    }
    if (!schema.treasury || !schema.realm_history) {
      if (!schema.treasury) console.error('Chybí schéma Treasury. Po záloze spusťte pnpm db:migrate --treasury-only.');
      if (!schema.realm_history) console.error('Chybí historie záznamů arén. Po záloze spusťte pnpm db:migrate --realm-history-only.');
      process.exitCode = 1;
      return;
    }
    if (!schema.living_character || !schema.realms || !schema.equipment || !schema.identity || !schema.connected_realms || !schema.living_world || !schema.living_kingdom) {
      if (!schema.living_character) console.error('Chybí schéma postavy. Po záloze spusťte pnpm db:migrate --living-character-only.');
      if (!schema.realms) console.error('Chybí schéma arén. Po záloze spusťte pnpm db:migrate --realms-only.');
      if (!schema.equipment) console.error('Chybí schéma výbavy. Po záloze spusťte pnpm db:migrate --equipment-only.');
      if (!schema.identity) console.error('Chybí historie ér. Po záloze spusťte pnpm db:migrate --ascension-identity-only.');
      if (!schema.connected_realms) console.error('Chybí schéma integrací. Po záloze spusťte pnpm db:migrate --connected-realms-only.');
      if (!schema.living_world) console.error('Chybí schéma Daily Hunt. Po záloze spusťte pnpm db:migrate --living-world-only.');
      if (schema.equipment && !schema.living_kingdom) console.error('Chybí slot pro společníka. Po záloze spusťte pnpm db:migrate --living-kingdom-only.');
      process.exitCode = 1;
      return;
    }
    console.log('PostgreSQL odpovídá a potřebné schéma je připravené.');
    if (!api && !web) console.log('Pro běžný start použijte pnpm dev.');
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === '28P01' || code === '28000' || code === '3D000') {
      console.error('PostgreSQL odmítl přihlášení nebo vybranou databázi. Zkontrolujte DATABASE_URL v osobním .env.');
    } else {
      console.error('Připojení k nastavenému PostgreSQL selhalo. Pro lokální Compose ověřte docker compose ps postgres.');
    }
    process.exitCode = 1;
  } finally {
    await client.end().catch(() => undefined);
  }
}

void diagnose().catch(() => {
  console.error('Kontrola FORGE selhala. Zkontrolujte formát konfigurace.');
  process.exitCode = 1;
});
