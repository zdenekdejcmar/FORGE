import { readFileSync } from 'node:fs';
import { parse } from 'dotenv';

const rootEnv = new URL('../../../.env', import.meta.url);
const apiEnv = new URL('../../../apps/api/.env', import.meta.url);

function readEnvFile(url: URL) {
  try {
    return parse(readFileSync(url));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {};
    throw error;
  }
}

export function forgeEnvironment() {
  if (process.env.FORGE_SKIP_ENV_FILES === '1') return process.env;
  return { ...readEnvFile(rootEnv), ...readEnvFile(apiEnv), ...process.env };
}

export const defaultDatabaseUrl = 'postgres://forge:forge@localhost:5432/forge';
