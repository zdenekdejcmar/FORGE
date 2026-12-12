import { defaultDatabaseUrl, forgeEnvironment } from '../../../../packages/db/src/environment.js';

const env = forgeEnvironment();

export const config = {
  blizzardClientId: env.BLIZZARD_CLIENT_ID?.trim(),
  blizzardClientSecret: env.BLIZZARD_CLIENT_SECRET?.trim(),
  port: Number(env.PORT ?? 3001),
  host: env.FORGE_API_HOST ?? '0.0.0.0',
  jwtSecret: env.JWT_SECRET ?? 'development-secret',
  databaseUrl: env.DATABASE_URL ?? defaultDatabaseUrl,
  nodeEnv: env.NODE_ENV ?? 'development',
};
