import { spawn } from 'node:child_process';
import { qaEnvironment } from './qa-environment.js';

const pnpm = process.env.npm_execpath;
if (!pnpm) throw new Error('Run this command with pnpm test.');

const test = spawn(process.execPath, [
  pnpm, '-r', '--filter', './packages/domain', '--filter', './apps/api', '--filter', './apps/web', 'test',
], { stdio: 'inherit', env: { ...process.env, ...qaEnvironment() } });

test.on('exit', (code) => { process.exitCode = code ?? 1; });
test.on('error', () => { process.exitCode = 1; console.error('Unable to start the FORGE tests.'); });
