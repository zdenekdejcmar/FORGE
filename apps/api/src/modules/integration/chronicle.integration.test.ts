import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { buildApp } from '../../app.js';

let app: Awaited<ReturnType<typeof buildApp>>;
beforeAll(async () => { app = await buildApp(); await app.ready(); });
afterAll(async () => { await app.close(); });

async function account() {
  const signup = await app.inject({
    method: 'POST', url: '/auth/register',
    payload: { email: `chronicle-${randomUUID()}@forge.test`, password: 'TestPass123!' },
  });
  expect(signup.statusCode).toBe(201);
  const headers = { Authorization: `Bearer ${signup.json().token}` };
  expect((await app.inject({ method: 'POST', url: '/character', headers, payload: { name: 'Chronicle fixture' } })).statusCode).toBe(201);
  return (method: 'GET' | 'PUT' | 'POST', url: string, payload?: object) => app.inject({ method, url, headers, payload });
}

it('scopes chronology and search by owner and excludes private values from ordinary data', async () => {
  const owner = await account();
  const visitor = await account();
  const arena = await owner('POST', '/arenas', { name: 'Chronicle Metal', slug: 'chronicle-metal' });
  const arenaId = arena.json().id;
  const quest = await owner('POST', '/quests', { arenaId, title: 'Chronicle work', type: 'DAILY', difficulty: 'NORMAL', xpReward: 300 });
  expect(quest.statusCode).toBe(201);
  expect((await owner('PUT', '/inventory/title', { itemId: 'forge-warden' })).statusCode).toBe(403);
  expect((await owner('POST', `/quests/${quest.json().id}/complete`)).json().levelUp).toMatchObject({ character: true });
  expect((await owner('PUT', '/inventory/title', { itemId: 'forge-warden' })).statusCode).toBe(204);
  expect((await owner('PUT', '/inventory/frame', { itemId: 'forge-warden' })).statusCode).toBe(400);
  expect((await owner('GET', '/inventory')).json()).toMatchObject({
    equipped: { title: 'forge-warden' },
    acquisitions: { 'forge-warden': { source: 'level', acquiredAt: expect.any(String) } },
  });
  expect((await visitor('GET', '/inventory')).json()).toEqual({ unlocked: [], equipped: {} });

  const note = 'sensitive fixture with unique words';
  expect((await owner('PUT', '/journal/2025-01-01', { built: note })).body).not.toContain(note);
  expect((await owner('POST', '/daily/checkin', { states: { SLEEP: 'REST' }, reflection: note, privateState: 'DONE' })).statusCode).toBe(201);
  const pinned = await owner('POST', '/daily/checkin', { questId: quest.json().id });
  expect(pinned.statusCode).toBe(200);
  expect(JSON.parse(pinned.json().states)).toEqual({ SLEEP: 'REST' });
  expect((await owner('GET', '/daily/private/today')).json()).toEqual({ reflection: note, state: 'DONE' });
  const mystic = await owner('PUT', '/private/mystic/tracker/start', {
    id: randomUUID(), previousStartedAt: null, startedAt: '2025-01-04T10:00:00.000Z',
  });
  expect(mystic.statusCode).toBe(200);
  expect((await owner('GET', '/journal')).body).not.toContain(note);
  expect((await owner('GET', '/journal/2025-01-01')).body).not.toContain(note);
  expect((await owner('GET', '/journal/private')).body).toContain(note);
  expect((await visitor('GET', '/journal/private')).json().entries).toEqual([]);

  const week = await owner('GET', '/chronicle?period=week');
  expect(week.statusCode).toBe(200);
  expect(week.json().summary).toMatchObject({ quests: 1, xp: 300 });
  expect(week.body).not.toContain(note);
  const ledger = await owner('GET', `/chronicle?period=all&kind=xp&arenaId=${arenaId}`);
  expect(ledger.json().summary).toMatchObject({ quests: 1, xp: 300 });
  expect(ledger.json().events).toMatchObject([{ kind: 'xp', amount: 300, arenaId }]);
  expect((await visitor('GET', '/chronicle?period=all')).json().events).toEqual([]);
  expect((await owner('POST', '/chronicle/search', { query: 'Chronicle' })).json()).toMatchObject([
    { kind: 'arena', title: 'Chronicle Metal' }, { kind: 'quest', title: 'Chronicle work' },
  ]);
  const entry = { kind: 'output', title: 'Developer evidence', entryDate: '2025-01-01', values: { skill: 'api', evidence: note } };
  expect((await owner('POST', '/realms/developer/entries', { id: randomUUID(), entry })).statusCode).toBe(201);
  expect((await owner('POST', '/chronicle/search', { query: 'Developer evidence' })).json())
    .toMatchObject([{ kind: 'entry', title: entry.title, context: 'developer' }]);
  expect((await owner('POST', '/chronicle/search', { query: 'sensitive fixture' })).json()).toEqual([]);
  expect((await visitor('POST', '/chronicle/search', { query: 'Chronicle' })).json()).toEqual([]);

  const ordinary = await owner('GET', '/chronicle/export');
  expect(ordinary.statusCode).toBe(200);
  expect(ordinary.json()).toMatchObject({ includesPrivate: false });
  expect(ordinary.body).not.toContain(note);
  expect(ordinary.body).not.toContain('SEXUAL_DISCIPLINE');
  expect(ordinary.body).not.toContain('2025-01-04');
  expect((await owner('POST', '/private/export', { includePrivate: false })).statusCode).toBe(400);
  const extended = await owner('POST', '/private/export', { includePrivate: true });
  expect(extended.statusCode).toBe(200);
  expect(extended.headers['cache-control']).toBe('no-store');
  expect(extended.json()).toMatchObject({ includesPrivate: true, periods: [expect.objectContaining({ startedAt: '2025-01-04T10:00:00.000Z' })] });
  expect(extended.body).toContain(note);
  expect(extended.json().account).not.toHaveProperty('passwordHash');
});
