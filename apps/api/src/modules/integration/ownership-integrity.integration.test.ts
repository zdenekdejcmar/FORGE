import { randomUUID } from 'node:crypto';
import { expect, test } from 'vitest';
import { buildApp } from '../../app.js';

test('owner-only progress, attributes and rebirth routes preserve ledger ownership', async () => {
  const app = await buildApp();
  try {
    async function hero() {
      const signup = await app.inject({ method: 'POST', url: '/auth/register',
        payload: { email: randomUUID() + '@forge.test', password: 'TestPass123!' } });
      expect(signup.statusCode).toBe(201);
      const headers = { authorization: 'Bearer ' + signup.json().token };
      const character = await app.inject({ method: 'POST', url: '/character', headers, payload: { name: 'Owner QA' } });
      expect(character.statusCode).toBe(201);
      return headers;
    }

    const owner = await hero();
    const other = await hero();
    const arena = await app.inject({ method: 'POST', url: '/arenas', headers: owner, payload: { slug: 'qa-hall', name: 'QA Hall' } });
    expect(arena.statusCode).toBe(201);
    const path = '/progress/arenas/' + arena.json().id;
    expect((await app.inject({ url: path, headers: owner })).json()).toMatchObject({ totalXp: 0 });
    expect((await app.inject({ url: path, headers: other })).statusCode).toBe(404);
    expect((await app.inject({ url: '/progress/arenas', headers: other })).json()).toEqual([]);

    const attrs = await app.inject({ url: '/attributes', headers: owner });
    const award = '/attributes/' + attrs.json()[0].id + '/award';
    expect((await app.inject({ method: 'POST', url: award, headers: other, payload: { amount: 10 } })).statusCode).toBe(404);
    expect((await app.inject({ method: 'POST', url: award, headers: owner, payload: { amount: 10 } })).json()).toMatchObject({ amount: 10 });
    const rebirth = await app.inject({ method: 'POST', url: '/rebirths', headers: owner });
    expect(rebirth.statusCode).toBe(201);
    const current = await app.inject({ url: '/rebirths/current', headers: owner });
    expect(current.json()).toMatchObject({ id: rebirth.json().id });
    expect(current.headers['cache-control']).toBe('no-store');
    expect((await app.inject({ url: '/rebirths/current', headers: other })).json()).toBeNull();
    expect((await app.inject({ url: '/progress/xp-transactions', headers: other })).json()).toEqual([]);
  } finally {
    await app.close();
  }
}, 20000);

test('quest completion and abandonment serialize without granting or rewriting completion XP', async () => {
  const app = await buildApp();
  try {
    const signup = await app.inject({ method: 'POST', url: '/auth/register',
      payload: { email: randomUUID() + '@forge.test', password: 'TestPass123!' } });
    expect(signup.statusCode).toBe(201);
    const headers = { authorization: 'Bearer ' + signup.json().token };
    const post = (url: string, payload?: object) => app.inject({ method: 'POST', url, headers, payload });
    expect((await post('/character', { name: 'Quest QA' })).statusCode).toBe(201);
    const arena = await post('/arenas', { slug: 'quest-qa', name: 'Quest QA Hall' });
    expect(arena.statusCode).toBe(201);
    const input = { arenaId: arena.json().id, title: 'Verified quest', type: 'SIDE', difficulty: 'NORMAL', xpReward: 50 };
    expect((await post('/quests', { ...input, status: 'COMPLETED' })).statusCode).toBe(400);

    const quest = await post('/quests', input);
    expect(quest.statusCode).toBe(201);
    const path = '/quests/' + quest.json().id;
    const patch = (payload: object) => app.inject({ method: 'PATCH', url: path, headers, payload });
    expect((await patch({ status: 'COMPLETED' })).statusCode).toBe(400);
    const [completed, abandoned] = await Promise.all([post(path + '/complete'), post(path + '/abandon')]);
    expect([completed.statusCode, abandoned.statusCode].sort()).toEqual([200, 409]);
    const status = (await app.inject({ url: path, headers })).json().status;
    expect(status).toBe(completed.statusCode === 200 ? 'COMPLETED' : 'ABANDONED');
    const ledger = await app.inject({ url: '/progress/xp-transactions', headers });
    expect(ledger.json()).toHaveLength(completed.statusCode === 200 ? 1 : 0);

    if (status === 'ABANDONED') {
      expect((await patch({ status: 'ACTIVE' })).statusCode).toBe(200);
      expect((await post(path + '/complete')).statusCode).toBe(200);
    }
    expect((await patch({ status: 'ACTIVE' })).statusCode).toBe(409);
    expect((await patch({ xpReward: 500 })).statusCode).toBe(409);
    expect((await post(path + '/complete')).statusCode).toBe(409);
    expect((await app.inject({ url: '/progress/xp-transactions', headers })).json()).toEqual([
      expect.objectContaining({ sourceType: 'QUEST_COMPLETION', amount: 50, questId: quest.json().id }),
    ]);

    const archive = await app.inject({ method: 'PUT', url: '/arenas/' + input.arenaId + '/archive',
      headers, payload: { archived: true } });
    expect(archive.statusCode).toBe(200);
    expect((await post('/quests', input)).statusCode).toBe(404);
  } finally {
    await app.close();
  }
}, 20000);
