export const qaWebUrl = `http://127.0.0.1:${process.env.FORGE_QA_WEB_PORT ?? '15173'}`;
export const qaApiUrl = `http://127.0.0.1:${process.env.FORGE_QA_API_PORT ?? '13001'}`;

export function qaEnvironment() {
  const databaseUrl = process.env.FORGE_QA_DATABASE_URL;
  if (!databaseUrl) throw new Error('Set FORGE_QA_DATABASE_URL to your isolated PostgreSQL test database.');
  return {
    FORGE_SKIP_ENV_FILES: '1',
    DATABASE_URL: databaseUrl,
    JWT_SECRET: 'forge-qa-fixture-signing-key',
    BLIZZARD_CLIENT_ID: '',
    BLIZZARD_CLIENT_SECRET: '',
    PORT: new URL(qaApiUrl).port,
    FORGE_API_HOST: '127.0.0.1',
    FORGE_WEB_PORT: new URL(qaWebUrl).port,
    FORGE_WEB_ORIGINS: qaWebUrl,
    VITE_API_BASE_URL: qaApiUrl,
  };
}
