import { defaultDatabaseUrl, forgeEnvironment } from '../../../../packages/db/src/environment.js';

const env = forgeEnvironment();
const production = env.NODE_ENV === 'production';
const jwtSecret = env.JWT_SECRET;
if (production && (!jwtSecret || jwtSecret.trim().length < 24)) {
  throw new Error('Production requires an explicit JWT_SECRET of at least 24 characters.');
}

export const config = {
  blizzardClientId: env.BLIZZARD_CLIENT_ID?.trim(),
  blizzardClientSecret: env.BLIZZARD_CLIENT_SECRET?.trim(),
  port: Number(env.PORT ?? 3001),
  host: env.FORGE_API_HOST ?? '127.0.0.1',
  jwtSecret: jwtSecret || 'development-secret',
  webOrigins: env.FORGE_WEB_ORIGINS?.split(',').map((origin) => origin.trim()).filter(Boolean)
    ?? ['http://localhost:5173', 'http://127.0.0.1:5173'],
  databaseUrl: env.DATABASE_URL ?? defaultDatabaseUrl,
  nodeEnv: env.NODE_ENV ?? 'development',
};
