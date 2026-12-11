import { defineConfig, devices } from '@playwright/test';
import { resolve } from 'node:path';
import { qaApiUrl, qaEnvironment, qaWebUrl } from './scripts/qa-environment';

const env = qaEnvironment();
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: {
    timeout: 15_000,
  },
  fullyParallel: false,
  retries: 0,
  reporter: [['list']],
  use: {
    headless: true,
    baseURL: qaWebUrl,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    { command: 'node --import tsx src/server.ts', cwd: resolve('apps/api'), url: `${qaApiUrl}/docs/`,
      reuseExistingServer: false, env, timeout: 180_000 },
    { command: 'node node_modules/vite/bin/vite.js --host 127.0.0.1', cwd: resolve('apps/web'), url: qaWebUrl,
      reuseExistingServer: false, env, timeout: 180_000 },
  ],
});
