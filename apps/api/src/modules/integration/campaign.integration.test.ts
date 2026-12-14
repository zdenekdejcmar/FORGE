import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { azurePhase, calendarDay, defaultCampaign } from '../../../../../packages/domain/src/campaign.js';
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

  return (method: 'GET' | 'PUT' | 'POST' | 'DELETE', url: string, payload?: object) =>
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

it('archives the original era and campaign on concurrent Azure requests without touching character progression', async () => {
  const owner = await account();
  const visitor = await account();
  const oldPhase = { name: 'Obsidian Dragon', startsOn: '2026-03-01', checkpointOn: '2026-03-12' };
  await owner('PUT', '/me/life-phase', { ...defaultCampaign, phase: oldPhase, timeZone: 'UTC', hearthstoneEnabled: false });
  const created = await owner('PUT', '/character/eras/', { ...oldPhase, activeId: null, mode: 'start', motto: null,
    reflection: 'Fixture reflection', checkpointOn: undefined });
  expect(created.statusCode).toBe(200);
  const arena = await owner('POST', '/arenas', { name: 'Evolution QA', slug: 'evolution-qa' });
  const quest = await owner('POST', '/quests', { arenaId: arena.json().id, title: 'Recorded progress', type: 'MAIN', difficulty: 'NORMAL', xpReward: 500 });
  expect((await owner('POST', `/quests/${quest.json().id}/complete`)).statusCode).toBe(200);
  expect((await owner('PUT', '/inventory/title', { itemId: 'forge-warden' })).statusCode).toBe(204);
  const mystic = '/private/mystic/tracker';
  const frozen = '2026-12-13T21:00:00Z';
  const before = await Promise.all(['/character', '/progress/character', '/inventory'].map(async (url) => (await owner('GET', url)).body));
  vi.setSystemTime(new Date('2026-12-13T23:00:00Z'));
  try {
    const period = await owner('PUT', `${mystic}/start`, { id: randomUUID(), startedAt: frozen, previousStartedAt: null });
    expect(period.statusCode).toBe(200);
    const activeEraId = created.json().id;
    expect((await owner('POST', '/me/life-phase/azure', { activeEraId: randomUUID() })).statusCode).toBe(409);
    const transition = () => owner('POST', '/me/life-phase/azure', { activeEraId });
    const [first, retry] = await Promise.all([transition(), transition()]);
    expect(first.statusCode).toBe(200);
    expect(retry.json()).toEqual(first.json());
    expect(first.json()).toMatchObject({ phase: azurePhase, themeKey: 'azure-dragon',
      azure: { previousPhase: oldPhase }, timeZone: 'UTC', hearthstoneEnabled: false });
    expect((await owner('PUT', '/me/life-phase', { ...defaultCampaign, azureApplied: false })).statusCode).toBe(409);
    const eras = (await owner('GET', '/character/eras/private')).json();
    expect(eras).toHaveLength(2);
    expect(eras).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: activeEraId, startsOn: oldPhase.startsOn, endsOn: azurePhase.startsOn, reflection: 'Fixture reflection' }),
      expect.objectContaining({ name: azurePhase.name, startsOn: azurePhase.startsOn, endsOn: null }),
    ]));
    expect((await visitor('GET', '/me/life-phase')).json()).toEqual(defaultCampaign);
    const mysticAfter = (await owner('POST', `${mystic}/reveal`)).json();
    expect(mysticAfter.active).toEqual(period.json().active);
    expect(mysticAfter.history).toEqual(period.json().history);
  } finally {
    vi.useRealTimers();
  }
  const after = await Promise.all(['/character', '/progress/character', '/inventory'].map(async (url) => (await owner('GET', url)).body));
  expect(after).toEqual(before);
});

it('keeps new Treasury amounts private and applies recorded movements after the latest checkpoint', async () => {
  const owner = await account();
  const visitor = await account();
  const base = { day: '2025-01-03', category: 'food', assigned: null, confirmed: false };
  const balance = { ...base, kind: 'checkpoint', title: 'Synthetic opening', day: '2025-01-02', amount: 4510 };
  const first = randomUUID();
  const expense = { ...base, kind: 'expense', title: 'Synthetic expense', amount: 11, confirmed: true };
  const add = (id: string, entry: object) => owner('POST', '/private/treasury/entries', { id, entry });
  const view = () => owner('GET', '/private/treasury');
  expect((await app.inject('/private/treasury')).statusCode).toBe(401);
  expect((await view()).json().estimate).toBeNull();
  expect((await add(first, balance)).statusCode).toBe(201);
  const expenseId = randomUUID();
  const results = await Promise.all([add(expenseId, expense), add(expenseId, expense)]);
  expect(results.map((response) => response.statusCode).sort()).toEqual([200, 201]);
  expect((await add(randomUUID(), { ...expense, day: balance.day })).statusCode).toBe(201);
  expect((await add(randomUUID(), { ...base, kind: 'plan', title: 'Unconfirmed plan', amount: null })).statusCode).toBe(201);
  expect((await add(randomUUID(), { ...base, kind: 'fund', title: 'Synthetic target', amount: 2200, assigned: 400 })).statusCode).toBe(201);
  const overview = await view();
  expect(overview.headers['cache-control']).toBe('no-store');
  expect(overview.json().estimate).toEqual({ checkpointId: first, halere: '4499', unconfirmed: 1 });
  expect(overview.json().entries).toContainEqual(expect.objectContaining({ kind: 'plan', amount: null }));
  expect((await visitor('GET', '/private/treasury')).json().entries).toEqual([]);
  expect((await visitor('PUT', `/private/treasury/entries/${expenseId}`, { entry: expense, revision: 1 })).statusCode).toBe(404);
  expect((await visitor('DELETE', `/private/treasury/entries/${expenseId}`, { revision: 1 })).statusCode).toBe(404);
  const edited = await owner('PUT', `/private/treasury/entries/${expenseId}`, { entry: { ...expense, amount: 12 }, revision: 1 });
  expect(edited.json()).toMatchObject({ amount: 12, revision: 2 });
  expect((await view()).json().estimate.halere).toBe('4498');
  expect((await owner('DELETE', `/private/treasury/entries/${expenseId}`, { revision: 2 })).statusCode).toBe(204);
  expect((await add(expenseId, expense)).statusCode).toBe(409);
  expect((await view()).json().estimate.halere).toBe('4510');
  const newCheckpoint = randomUUID();
  expect((await add(newCheckpoint, { ...balance, day: '2025-01-03', amount: 9234 })).statusCode).toBe(201);
  expect((await view()).json().estimate).toMatchObject({ halere: '9234', checkpointId: newCheckpoint });
  expect((await owner('GET', '/progress/character')).json().totalXp).toBe(0);
  expect((await owner('GET', '/chronicle/export')).body).not.toContain('Synthetic opening');
});

it('keeps optional training data, career evidence and private Mystic notes in their original journals', async () => {
  const owner = await account();
  const visitor = await account();
  const lift = await owner('POST', '/warrior/baseline', { lift: 'deadlift', grams: 140000 });
  expect(lift.statusCode).toBe(200);
  expect((await owner('POST', '/warrior/baseline', { lift: 'deadlift', grams: 99000 })).json()).toEqual(lift.json());
  const date = '2025-02-01';
  const liftId = randomUUID();
  const training = { kind: 'exercise', title: 'Deadlift QA', entryDate: date, values: { weight: 85 } };
  const warrior = '/realms/warrior/entries';
  expect((await owner('POST', warrior, { id: liftId, entry: training })).statusCode).toBe(201);
  expect((await owner('GET', warrior)).json().entries[0]).toMatchObject({ id: liftId, values: { weight: 85 } });
  expect((await owner('GET', warrior)).json().entries[0].values).toEqual({ weight: 85 });
  expect((await owner('GET', '/warrior/summary')).json().records.deadlift.grams).toBe(140000);
  expect((await owner('PUT', `${warrior}/${liftId}`, { ...training, values: { note: 'Fixture technique' } })).statusCode).toBe(200);
  expect((await visitor('DELETE', `${warrior}/${liftId}`)).statusCode).toBe(404);
  expect((await owner('DELETE', `${warrior}/${liftId}`)).statusCode).toBe(204);
  expect((await owner('POST', warrior, { id: liftId, entry: training })).statusCode).toBe(409);
  expect((await owner('GET', warrior)).json().entries).toEqual([]);

  const id = randomUUID();
  const careerEntry = { kind: 'milestone', entryDate: date, title: 'Fixture capability',
    values: { skill: 'logs', status: 'pending', evidence: 'Fixture evidence stays at the source.', next: 'Review' } };
  const careerRequest = { id, entry: careerEntry };
  expect((await owner('POST', '/realms/developer/entries', careerRequest)).statusCode).toBe(201);
  expect((await owner('POST', '/realms/developer/entries', careerRequest)).statusCode).toBe(200);
  const career = (await owner('GET', '/chronicle?period=all&kind=career')).json();
  expect(career.events).toEqual([expect.objectContaining({ id, day: date, detail: 'pending', recordedAt: expect.any(String), amount: null })]);
  expect(JSON.stringify(career)).not.toContain(careerEntry.values.evidence);
  expect((await visitor('GET', '/chronicle?period=all&kind=career')).json().events).toEqual([]);

  const note = { id: randomUUID(), entry: { kind: 'reflection', entryDate: date, title: 'Fixture private reflection',
    values: { note: 'Explicit private text.' } } };
  const mystic = '/private/realms/mystic/entries';
  expect((await owner('POST', mystic, note)).statusCode).toBe(201);
  expect((await owner('GET', mystic)).headers['cache-control']).toBe('no-store');
  expect((await owner('GET', '/chronicle?period=all')).body).not.toContain(note.entry.title);
  expect((await owner('GET', '/chronicle/export')).body).not.toContain(note.entry.title);
  expect((await owner('PUT', `${mystic}/${note.id}`, { ...note.entry, values: { note: 'Updated explicitly.' } })).statusCode).toBe(200);
  expect((await owner('DELETE', `${mystic}/${note.id}`)).statusCode).toBe(204);
  expect((await owner('GET', mystic)).json().entries).toEqual([]);
  expect((await owner('GET', '/progress/character')).json().totalXp).toBe(0);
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
