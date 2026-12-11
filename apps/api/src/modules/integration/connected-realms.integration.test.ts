import { randomBytes, randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { expect, test } from 'vitest';
import { realmConnections } from '../../../../../packages/db/src/schema.js';
import { buildApp } from '../../app.js';

test('OAuth binds to the browser, consumes state once, refreshes encrypted credentials and disconnects', async () => {
  const email = 'realms-' + randomUUID() + '@forge.test';
  const origin = 'http://localhost:5173';
  const code = 'fixture-oauth-code';
  const initialAccess = 'fixture-short-access';
  const refresh = 'fixture-refresh-secret';
  let tokenCalls = 0;
  let digest: string | null = null;
  let discordFailure = false;
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    const headers = new Headers(init?.headers);
    if (url.hostname === 'oauth2.googleapis.com') {
      tokenCalls++;
      const body = init?.body as URLSearchParams;
      if (body.get('grant_type') === 'authorization_code') {
        expect(body.get('code')).toBe(code);
        const { digest: s256 } = await import('../connected-realms/security.js');
        expect(s256(body.get('code_verifier')!)).toBe(digest);
        return Response.json({ access_token: initialAccess, refresh_token: refresh, expires_in: 30 });
      }
      expect(body.get('refresh_token')).toBe(refresh);
      return Response.json({ access_token: 'fixture-new-access', expires_in: 3600 });
    }
    if (url.hostname === 'discord.com') {
      expect(url.pathname).toBe('/api/v10/guilds/123456789012345678');
      expect(url.searchParams.get('with_counts')).toBe('true');
      expect(headers.get('Authorization')).toBe('Bot fixture-bot-secret');
      if (discordFailure) return Response.json({ message: 'fixture error with sensitive text' }, { status: 429 });
      return Response.json({ id: '123456789012345678', name: 'Fixture community', approximate_member_count: 70 });
    }
    expect(headers.get('Authorization')).toBe('Bearer fixture-new-access');
    if (url.hostname === 'youtubeanalytics.googleapis.com') {
      return Response.json({ rows: [[81, 100, 75, 43]] });
    }
    expect(url.pathname).toBe('/youtube/v3/channels');
    return Response.json({items: [{ id: 'fixture-channel', snippet: { title: 'Fixture channel' },
      statistics: { subscriberCount: '42' }, contentDetails: {} }]});
  };
  const app = await buildApp({ fetcher, env: {
    FORGE_CONNECTED_OWNER_EMAIL: email,
    FORGE_CONNECTED_WEB_ORIGIN: origin,
    FORGE_INTEGRATION_KEY: randomBytes(32).toString('base64url'),
    FORGE_YOUTUBE_CLIENT_ID: 'fixture-client',
    FORGE_YOUTUBE_CLIENT_SECRET: 'fixture-client-secret',
    FORGE_YOUTUBE_REDIRECT_URI: 'http://localhost:3001/connected-realms/youtube/callback',
    FORGE_INSTAGRAM_APP_ID: 'incomplete-fixture',
    FORGE_DISCORD_GUILD_ID: '123456789012345678',
    FORGE_DISCORD_BOT_TOKEN: 'fixture-bot-secret',
  } });
  await app.ready();
  try {
    const session = await app.inject({ method: 'POST', url: '/auth/register', payload: { email, password: 'TestPass123!' } });
    expect(session.statusCode).toBe(201);
    const headers = { origin, authorization: 'Bearer ' + session.json().token };
    const post = (path: string) => app.inject({ method: 'POST', url: '/connected-realms/' + path, headers });
    const list = () => app.inject({ method: 'GET', url: '/connected-realms', headers });
    expect((await app.inject({ url: '/connected-realms' })).statusCode).toBe(401);
    expect((await list()).json()).toMatchObject([{ status: 'DISCONNECTED' }, { status: 'NOT_CONFIGURED' }, { status: 'DISCONNECTED' }]);
    expect((await post('instagram/authorize')).statusCode).toBe(409);
    expect((await app.inject({method:'POST', url:'/connected-realms/youtube/authorize',
      headers: { ...headers, origin: 'https://other.invalid' }})).statusCode).toBe(409);
    const start = await post('youtube/authorize');
    expect(start.statusCode).toBe(200);
    const authorization = new URL(start.json().url);
    expect(authorization.origin).toBe('https://accounts.google.com');
    expect(authorization.searchParams.get('code_challenge_method')).toBe('S256');
    digest = authorization.searchParams.get('code_challenge');
    const state = authorization.searchParams.get('state')!;
    const cookie = (start.headers['set-cookie'] as string).split(';')[0];
    function callback(selectedState: string, browserCookie?: string) {
      return app.inject({ url: '/connected-realms/youtube/callback?' + new URLSearchParams({ state: selectedState, code }),
        headers: browserCookie ? { cookie: browserCookie } : undefined });
    }
    expect((await callback(state)).statusCode).toBe(400);
    expect((await callback(randomBytes(32).toString('base64url'), cookie)).statusCode).toBe(400);
    expect(tokenCalls).toBe(0);
    const authorized = await callback(state, cookie);
    expect(authorized.statusCode).toBe(303);
    expect(authorized.headers.location).toBe(origin + '/integrations#youtube');
    expect((await callback(state, cookie)).statusCode).toBe(400);
    expect(tokenCalls).toBe(1);
    const [stored] = await app.db.select().from(realmConnections).where(eq(realmConnections.userId, session.json().user.id));
    expect(stored.credentials).toBeTruthy();
    expect(stored.credentials).not.toContain(initialAccess);
    expect(stored.credentials).not.toContain(refresh);
    expect((await post('youtube/test')).json()).toMatchObject({ status: 'CONNECTED', snapshots: [] });
    expect(tokenCalls).toBe(2);
    const synced = await post('youtube/sync');
    expect(synced.json()).toMatchObject({ status: 'CONNECTED', accountName: 'Fixture channel',
      snapshots: [{data: {metrics: [{ value: 42 }], report: { metrics: [{value:81}, {value:100}, {value:75}, {value:43}] }}}] });
    expect(synced.body).not.toContain(refresh);
    expect(synced.body).not.toContain('fixture-new-access');
    expect(tokenCalls).toBe(2);
    expect((await post('discord/sync')).json()).toMatchObject({ status:'CONNECTED', accountName:'Fixture community' });
    discordFailure = true;
    const failure = await post('discord/sync');
    expect(failure.json()).toMatchObject({ status: 'RATE_LIMITED', accountName: 'Fixture community' });
    expect(failure.body).not.toContain('fixture error with sensitive text');
    expect((await post('youtube/disconnect')).json()).toMatchObject({ status:'DISCONNECTED', snapshots:[], accountName:null });
    expect((await post('youtube/sync')).json()).toMatchObject({ status:'AUTHORIZATION_REQUIRED' });
  } finally {
    await app.close();
  }
});
