import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { buildApp } from '../../app.js';

let app: Awaited<ReturnType<typeof buildApp>>;
beforeAll(async () => { app = await buildApp(); await app.ready(); });
afterAll(async () => { await app.close(); });

async function account() {
  const signup = await app.inject({
    method: 'POST', url: '/auth/register',
    payload: { email: `living-${randomUUID()}@forge.test`, password: 'TestPass123!' },
  });
  expect(signup.statusCode).toBe(201);
  const headers = { Authorization: `Bearer ${signup.json().token}` };
  return (method: 'GET' | 'PUT' | 'POST', url: string, payload?: object) =>
    app.inject({ method, url, headers, payload });
}

it('records a real improvement exactly once and keeps correction and account boundaries', async () => {
  const owner = await account();
  const other = await account();
  const initial = { id: randomUUID(), lift: 'bench', grams: 75000, performedOn: '2025-01-01' };
  expect((await owner('POST', '/warrior/performances', initial)).json()).toMatchObject({ record: false });
  const improvement = { ...initial, id: randomUUID(), grams: 80000, performedOn: '2025-02-01' };
  const replies = await Promise.all([
    owner('POST', '/warrior/performances', improvement),
    owner('POST', '/warrior/performances', improvement),
  ]);
  expect(replies.map((reply) => reply.json().record).sort()).toEqual([false, true]);
  const edit = { grams: 79000, performedOn: improvement.performedOn };
  expect((await other('PUT', `/warrior/performances/${improvement.id}`, edit)).statusCode).toBe(404);
  expect((await owner('PUT', `/warrior/performances/${improvement.id}`, edit)).statusCode).toBe(200);
  expect((await owner('GET', '/warrior/summary')).json()).toMatchObject({
    records: { bench: { grams: 79000 } }, totalGrams: null,
  });
  expect((await owner('GET', '/warrior/records')).json()).toMatchObject([{ grams: 80000 }]);
  expect((await other('GET', '/warrior/lifts/bench')).json()).toEqual([]);
  expect((await other('GET', '/warrior/records')).json()).toEqual([]);
  expect((await owner('POST', '/warrior/performances', { ...improvement, date: 'invalid' })).statusCode).toBe(400);
});

it('keeps Mystic milestone awards private and unique across concurrent reveal, reset and reload', async () => {
  const owner = await account();
  const other = await account();
  const base = '/private/mystic/tracker';
  expect((await app.inject({ method: 'POST', url: `${base}/reveal` })).statusCode).toBe(401);
  expect((await owner('POST', `${base}/reveal`)).json().active).toBeNull();
  const start = { id: randomUUID(), previousStartedAt: null, startedAt: new Date(Date.now() - 23 * 86_400_000).toISOString() };
  const started = await owner('PUT', `${base}/start`, start);
  expect(started.statusCode).toBe(200);
  expect(started.headers['cache-control']).toBe('no-store');
  expect(started.json().newlyEarned).toEqual([7, 21]);
  const correction = { ...start, previousStartedAt: start.startedAt, startedAt: new Date(Date.now() - 42 * 86_400_000).toISOString() };
  const changes = await Promise.all([owner('PUT', `${base}/start`, correction), owner('PUT', `${base}/start`, correction)]);
  expect(changes.flatMap((response) => response.json().newlyEarned)).toEqual([40]);
  expect((await other('POST', `${base}/reveal`)).json()).toMatchObject({ active: null, history: [], milestones: [] });
  const reset = { activeId: start.id, nextId: randomUUID() };
  expect((await other('POST', `${base}/reset`, reset)).statusCode).toBe(409);
  await Promise.all([owner('POST', `${base}/reset`, reset), owner('POST', `${base}/reset`, reset)]);
  await app.close();
  app = await buildApp();
  await app.ready();
  const loaded = (await owner('POST', `${base}/reveal`)).json();
  expect(loaded.active.id).toBe(reset.nextId);
  expect(loaded.history).toHaveLength(1);
  expect(loaded.milestones.map(({ days }: { days: number }) => days)).toEqual([7, 21, 40]);
  expect(loaded.newlyEarned).toEqual([]);
});
