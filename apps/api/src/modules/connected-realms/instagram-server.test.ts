import { createHmac } from 'node:crypto';
import { expect, test } from 'vitest';
import { inspectInstagramServerToken, instagramServerAdapter } from './instagram-server.js';

const target = { accountId: '17841400000000001', username: 'test_ig', appId: '1001', systemUserId: '1002',
  access: 'synthetic-access', appSecret: 'syntheticappsecret' };
const valid = { app_id: target.appId, user_id: target.systemUserId, type: 'SYSTEM_USER', is_valid: true, expires_at: 0,
  scopes: ['instagram_basic', 'instagram_manage_insights'] };

test('inspects exact read-only Meta grant and reads only the pinned Instagram account', async () => {
  const paths: string[] = [];
  const fetcher: typeof fetch = async (input, init) => {
    const request = new URL(String(input));
    const headers = new Headers(init?.headers);
    expect(request.origin).toBe('https://graph.facebook.com');
    expect(init?.redirect).toBe('error');
    expect(init?.method ?? 'GET').toBe('GET');
    paths.push(request.pathname);
    if (request.pathname.endsWith('/debug_token')) {
      expect(headers.get('Authorization') === 'Bearer ' + target.appId + '|' + target.appSecret).toBe(true);
      expect(request.searchParams.get('input_token') === target.access).toBe(true);
      return Response.json({ data: valid });
    }
    expect(headers.get('Authorization') === 'Bearer ' + target.access).toBe(true);
    expect(request.searchParams.has('access_token')).toBe(false);
    expect(request.searchParams.get('appsecret_proof') === createHmac('sha256', target.appSecret).update(target.access).digest('hex')).toBe(true);
    if (request.pathname.endsWith('/' + target.accountId)) {
      return Response.json({ id: target.accountId, username: target.username, followers_count: 21, media_count: 8 });
    }
    if (request.pathname.endsWith('/' + target.accountId + '/insights')) {
      expect(request.searchParams.get('metric_type')).toBe('total_value');
      expect(Number(request.searchParams.get('until')) - Number(request.searchParams.get('since'))).toBe(7 * 86400);
      return Response.json({ data: [{ name: 'reach', total_value: { value: 15 } }, { name: 'views', total_value: { value: 41 } }] });
    }
    return Response.json({ data: [] });
  };
  const result = await inspectInstagramServerToken(target, 'v27.0', fetcher);
  expect(result.credentials.expiresAt).toBe(0);
  expect(result.snapshot).toMatchObject({ accountId: target.accountId, accountName: '@test_ig',
    metrics: [{ value: 21 }, { value: 8 }, { name: 'Dosah za 7 dní', value: 15 }, { name: 'Zhlédnutí za 7 dní', value: 41 }] });
  expect(paths).toEqual(['/v27.0/debug_token', '/v27.0/' + target.accountId, '/v27.0/' + target.accountId + '/insights',
    '/v27.0/' + target.accountId + '/media']);
});

test.each([
  [{ is_valid: false }, 'TOKEN_EXPIRED'], [{ expires_at: 1 }, 'TOKEN_EXPIRED'],
  [{ data_access_expires_at: 1 }, 'TOKEN_EXPIRED'], [{ app_id: '9999' }, 'AUTHORIZATION_REQUIRED'],
  [{ user_id: '9999' }, 'AUTHORIZATION_REQUIRED'], [{ scopes: ['instagram_basic'] }, 'INSUFFICIENT_PERMISSIONS'],
  [{ scopes: [...valid.scopes, 'instagram_content_publish'] }, 'INSUFFICIENT_PERMISSIONS'],
])('rejects unusable token metadata before querying an Instagram profile (%j)', async (metadata, status) => {
  let requests = 0;
  const fetcher = async () => { requests++; return Response.json({ data: { ...valid, ...metadata } }); };
  await expect(inspectInstagramServerToken(target, 'v27.0', fetcher)).rejects.toMatchObject({ status });
  expect(requests).toBe(1);
});

test('refuses an account mismatch before fetching any insights and refuses expired stored credentials without fetching', async () => {
  let requests = 0;
  const fetcher: typeof fetch = async () => { requests++; return Response.json({ id: target.accountId, username: 'other' }); };
  await expect(instagramServerAdapter({ ...target, expiresAt: 0 }, 'v27.0', fetcher).read())
    .rejects.toMatchObject({ status: 'INSUFFICIENT_PERMISSIONS' });
  await expect(instagramServerAdapter({ ...target, expiresAt: 1 }, 'v27.0', fetcher).read())
    .rejects.toMatchObject({ status: 'TOKEN_EXPIRED' });
  expect(requests).toBe(1);
});
