import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { buildApp } from '../../app.js';

let app: Awaited<ReturnType<typeof buildApp>>;
beforeAll(async () => { app = await buildApp(); await app.ready(); });
afterAll(async () => { await app.close(); });

async function account() {
  const signup = await app.inject({
    method: 'POST', url: '/auth/register',
    payload: { email: `realm-${randomUUID()}@forge.test`, password: 'TestPass123!' },
  });
  expect(signup.statusCode).toBe(201);
  const headers = { Authorization: `Bearer ${signup.json().token}` };
  return (method: 'GET' | 'PUT' | 'POST', url: string, payload?: object) => app.inject({ method, url, headers, payload });
}

it('validates realm-specific fields and keeps private journals in owner-only endpoints', async () => {
  const owner = await account();
  const other = await account();
  const entry = { kind: 'dream', title: 'Private fixture', entryDate: '2025-01-01', values: { lucidity: 4, symbols: 'River' } };
  const payload = { id: randomUUID(), entry };
  expect((await owner('GET', '/realms/mystic/entries')).statusCode).toBe(404);
  expect((await owner('POST', '/private/realms/mystic/entries', payload)).statusCode).toBe(201);
  expect((await owner('POST', '/private/realms/mystic/entries', payload)).statusCode).toBe(200);
  const stored = await owner('GET', '/private/realms/mystic/entries');
  expect(stored.headers['cache-control']).toBe('no-store');
  expect(stored.json().entries).toEqual([{ id: payload.id, ...entry }]);
  expect((await other('GET', '/private/realms/mystic/entries')).json().entries).toEqual([]);
  expect((await other('PUT', `/private/realms/mystic/entries/${payload.id}`, entry)).statusCode).toBe(404);
  expect((await owner('POST', '/realms/warrior/entries', payload)).statusCode).toBe(400);
  const malformed = { id: randomUUID(), entry: { ...entry, values: { lucidity: 7 } } };
  expect((await owner('POST', '/private/realms/mystic/entries', malformed)).statusCode).toBe(400);
  const corrected = { ...entry, values: { lucidity: 3 } };
  expect((await owner('PUT', `/private/realms/mystic/entries/${payload.id}`, corrected)).json()).toMatchObject(corrected);
});
