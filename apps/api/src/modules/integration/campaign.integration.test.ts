import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { calendarDay, defaultCampaign } from '../../../../../packages/domain/src/campaign.js';
import { buildApp } from '../../app.js';

let app: Awaited<ReturnType<typeof buildApp>>;
beforeAll(async () => { app = await buildApp(); await app.ready(); });
afterAll(async () => { await app.close(); });

async function account() {
  const signup = await app.inject({
    method: 'POST', url: '/auth/register',
    payload: { email: `checkin-${randomUUID()}@forge.test`, password: 'TestPass123!' },
  });
  expect(signup.statusCode).toBe(201);
  const headers = { Authorization: `Bearer ${signup.json().token}` };
  const character = await app.inject({ method: 'POST', url: '/character', headers, payload: { name: 'Test character' } });
  expect(character.statusCode).toBe(201);

  return (method: 'GET' | 'PUT' | 'POST', url: string, payload?: object) =>
    app.inject({ method, url, headers, payload });
}

it('persists campaign settings for the authenticated owner and validates calendar dates', async () => {
  const owner = await account();
  const visitor = await account();
  const phase = { name: 'Test campaign', startsOn: '2026-03-03', checkpointOn: '2026-03-05' };
  const preferences = { ...defaultCampaign, phase, themeKey: 'classic', hearthstoneEnabled: false };
  const invalid = await owner('PUT', '/me/life-phase', { ...preferences, phase: { ...phase, startsOn: '2026-02-30' } });
  expect(invalid.statusCode).toBe(400);
  const foreign = await owner('PUT', '/me/life-phase', { ...preferences, userId: randomUUID() });
  expect(foreign.statusCode).toBe(400);
  expect((await owner('PUT', '/me/life-phase', preferences)).statusCode).toBe(200);
  expect((await owner('GET', '/me/life-phase')).json()).toEqual(preferences);
  expect((await visitor('GET', '/me/life-phase')).json()).toEqual(defaultCampaign);
});

it('upserts a single local day without XP and rejects a different owner’s quest links', async () => {
  const owner = await account();
  const visitor = await account();
  const timeZone = 'America/Los_Angeles';
  expect((await owner('PUT', '/me/life-phase', { ...defaultCampaign, timeZone })).statusCode).toBe(200);

  const arena = await owner('POST', '/arenas', { name: 'Test arena', slug: 'test-arena' });
  expect(arena.statusCode).toBe(201);
  const quest = await owner('POST', '/quests', {
    arenaId: arena.json().id, title: 'Test quest', type: 'DAILY', difficulty: 'NORMAL', xpReward: 50,
  });
  expect(quest.statusCode).toBe(201);
  const questId = quest.json().id;
  expect((await visitor('POST', '/daily/checkin', { questId })).statusCode).toBe(404);
  expect((await visitor('POST', '/fair-enemies/today', { questId, name: 'Test obstacle' })).statusCode).toBe(404);

  const fields = { states: { SLEEP: 'REST' }, questId, energy: 3, reflection: 'Fixture note.', privateState: 'DONE', archetype: 'MYSTIC' };
  const responses = await Promise.all([owner('POST', '/daily/checkin', fields), owner('POST', '/daily/checkin', fields)]);
  expect(responses.map((response) => response.statusCode).sort()).toEqual([200, 201]);
  const checkinId = responses[0].json().id;
  expect(responses[1].json().id).toBe(checkinId);
  const saved = await owner('POST', '/daily/checkin', { states: fields.states, energy: 4 });
  expect(saved.statusCode).toBe(200);
  const loaded = await owner('GET', '/daily/today');
  expect(loaded.json()).toMatchObject({
    id: checkinId, entryDate: calendarDay(new Date(), timeZone), questId, energy: 4,
    archetype: 'MYSTIC',
  });
  expect(saved.json()).not.toHaveProperty('reflection');
  expect(loaded.json()).not.toHaveProperty('reflection');
  expect(loaded.json().states).not.toContain('SEXUAL_DISCIPLINE');
  const history = await owner('GET', '/daily/history');
  expect(history.body).not.toContain('SEXUAL_DISCIPLINE');
  expect(history.body).not.toContain(fields.reflection);
  const privateDay = await owner('GET', '/daily/private/today');
  expect(privateDay.headers['cache-control']).toBe('no-store');
  expect(privateDay.json()).toEqual({ reflection: fields.reflection, state: 'DONE' });
  expect((await visitor('GET', '/daily/private/today')).json()).toEqual({ reflection: null, state: null });
  expect((await visitor('GET', '/daily/today')).json()).toBeNull();

  const obstacle = { questId, name: 'Test obstacle', action: 'One short focused task.' };
  const enemies = await Promise.all([owner('POST', '/fair-enemies/today', obstacle), owner('POST', '/fair-enemies/today', obstacle)]);
  expect(enemies.map((response) => response.statusCode).sort()).toEqual([200, 201]);
  expect(enemies[0].json().id).toBe(enemies[1].json().id);
  expect((await owner('GET', '/fair-enemies/today')).json()).toMatchObject(obstacle);
  expect((await owner('GET', '/progress/character')).json().totalXp).toBe(0);

  const opponentId = enemies[0].json().id;
  expect((await owner('POST', `/fair-enemies/${opponentId}/defeat`)).statusCode).toBe(409);
  const completions = await Promise.all([owner('POST', `/quests/${questId}/complete`), owner('POST', `/quests/${questId}/complete`)]);
  expect(completions.map(({ statusCode }) => statusCode).sort()).toEqual([200, 409]);
  expect(completions.find(({ statusCode }) => statusCode === 200)?.json()).toMatchObject({ opponentsDefeated: 1 });
  expect((await owner('GET', '/fair-enemies/today')).json()).toMatchObject({ status: 'DEFEATED' });
  expect((await owner('POST', `/fair-enemies/${opponentId}/defeat`)).json()).toMatchObject({ newlyDefeated: false, xp: 0 });
});
