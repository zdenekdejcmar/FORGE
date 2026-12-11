import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { forgeEnvironment } from '../../../../packages/db/src/environment';

vi.mock('node:fs', async (original) => {
  const fs = await original<typeof import('node:fs')>();
  return { ...fs, readFileSync: vi.fn(fs.readFileSync) };
});

const read = vi.mocked(readFileSync);

afterEach(() => {
  vi.unstubAllEnvs();
  read.mockReset();
});

it('loads the repository environment and API overrides, independent of the working directory', () => {
  vi.stubEnv('FORGE_SKIP_ENV_FILES', '');
  vi.stubEnv('DATABASE_URL', undefined);
  vi.stubEnv('JWT_SECRET', undefined);
  vi.stubEnv('BLIZZARD_CLIENT_SECRET', undefined);
  vi.stubEnv('BLIZZARD_CLIENT_ID', 'fixture-process-client');
  const root = new URL('../../../../.env', import.meta.url).href;
  const api = new URL('../../.env', import.meta.url).href;

  read.mockImplementation((file) => {
    if (String(file) === root) return Buffer.from('DATABASE_URL=fixture-db\nJWT_SECRET=fixture-signing');
    if (String(file) === api) return Buffer.from('BLIZZARD_CLIENT_ID=fixture-file-client\nBLIZZARD_CLIENT_SECRET=fixture-secret');
    throw new Error('Unexpected config file');
  });

  expect(forgeEnvironment()).toMatchObject({
    DATABASE_URL: 'fixture-db',
    JWT_SECRET: 'fixture-signing',
    BLIZZARD_CLIENT_ID: 'fixture-process-client',
    BLIZZARD_CLIENT_SECRET: 'fixture-secret',
  });
});

it('skips both environment files for isolated QA', () => {
  vi.stubEnv('FORGE_SKIP_ENV_FILES', '1');
  vi.stubEnv('DATABASE_URL', 'fixture-qa-db');
  expect(forgeEnvironment().DATABASE_URL).toBe('fixture-qa-db');
  expect(read).not.toHaveBeenCalled();
});
