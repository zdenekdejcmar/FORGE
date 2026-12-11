import { randomUUID } from 'node:crypto';
import { expect, test } from 'vitest';
import { buildApp } from '../../app.js';

test('identity and era history persist across API restarts and private reflection requires consent', async () => {
  const reflection = 'Private synthetic reflection';
  const first = await buildApp();
  await first.ready();
  let headers = {};
  try {
    const signup = await first.inject({ method: 'POST', url: '/auth/register',
      payload: { email: 'identity-' + randomUUID() + '@forge.test', password: 'TestPass123!' } });
    expect(signup.statusCode).toBe(201);
    headers = { Authorization: 'Bearer ' + signup.json().token };
    const character = await first.inject({ method: 'POST', url: '/character', headers,
      payload: { name: 'Character QA', archetype: 'Gnostik', natalSymbol: 'Virgo' } });
    expect(character.statusCode).toBe(201);
    expect((await first.inject({ method:'PATCH', url:'/character', headers,
      payload: { seasonalSymbol:'Sagittarius', faction:'QA Order', motto:'Synthetic motto' } })).statusCode).toBe(200);
    const firstEra = await first.inject({ method: 'PUT', url: '/character/eras', headers,
      payload: { activeId: null, mode: 'start', startsOn: '2025-01-03', name: 'First Era', motto: null, reflection } });
    expect(firstEra.statusCode).toBe(200);
    expect(firstEra.body).not.toContain(reflection);
    const next = await first.inject({ method: 'PUT', url: '/character/eras', headers,
      payload: { activeId: firstEra.json().id, mode: 'start', startsOn: '2025-02-01', name: 'Second Era', motto: 'Second motto' } });
    expect(next.statusCode).toBe(200);
  } finally {
    await first.close();
  }
  const restarted = await buildApp();
  await restarted.ready();
  try {
    const profile = await restarted.inject({ url: '/character', headers });
    expect(profile.json()).toMatchObject({ natalSymbol: 'Virgo', seasonalSymbol: 'Sagittarius', faction: 'QA Order',
      motto: 'Synthetic motto' });
    const eras = await restarted.inject({ url: '/character/eras', headers });
    expect(eras.json()).toMatchObject([
      { name: 'Second Era', endsOn: null, motto: 'Second motto' },
      { name: 'First Era', startsOn: '2025-01-03', endsOn: '2025-02-01' },
    ]);
    expect(eras.body).not.toContain(reflection);
    expect((await restarted.inject({ url: '/chronicle/export', headers })).json()).not.toHaveProperty('eras');
    expect((await restarted.inject({ url: '/character/eras/private' })).statusCode).toBe(401);
    const consent = await restarted.inject({ method: 'POST', url: '/private/export', headers, payload: { includePrivate: true } });
    expect(consent.statusCode).toBe(200);
    expect(consent.json().eras).toEqual(expect.arrayContaining([expect.objectContaining({ reflection })]));
  } finally {
    await restarted.close();
  }
});
