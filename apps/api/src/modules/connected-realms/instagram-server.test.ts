import { createHmac } from 'node:crypto';
import { expect, test } from 'vitest';
import { inspectInstagramServerToken, instagramMetaError, instagramServerAdapter, instagramServerInput } from './instagram-server.js';

const target = { accountId: '17841400000000001', username: 'test_ig', appId: '1001', systemUserId: '1002',
  access: 'synthetic-access', appSecret: 'syntheticappsecret' };
const valid = { app_id: target.appId, user_id: target.systemUserId, type: 'SYSTEM_USER', is_valid: true, expires_at: 0,
  scopes: ['instagram_basic', 'instagram_manage_insights'] };

test('preserves long Instagram access tokens during input validation', () => {
  const access = 'synthetic-'.repeat(500);
  const parsed = instagramServerInput.parse({ ...target, access });
  expect(parsed.access === access).toBe(true);
});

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
      return Response.json({ data: { ...valid, user_id: '1003', granular_scopes: [
        { scope: 'instagram_basic', target_ids: [target.accountId] }, { scope: 'instagram_manage_insights' },
      ] } });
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
  expect(result.inspection).toMatchObject({ appIdMatches: true, systemUserIdMatches: false, tokenType: 'SYSTEM_USER',
    granularScopes: [{ scope: 'instagram_basic', target: 'account-listed' }, { scope: 'instagram_manage_insights', target: 'not-listed' }] });
  expect(result.snapshot).toMatchObject({ accountId: target.accountId, accountName: '@test_ig',
    metrics: [{ value: 21 }, { value: 8 }, { name: 'Dosah za 7 dní', value: 15 }, { name: 'Zhlédnutí za 7 dní', value: 41 }] });
  expect(paths).toEqual(['/v27.0/debug_token', '/v27.0/' + target.accountId, '/v27.0/' + target.accountId + '/insights',
    '/v27.0/' + target.accountId + '/media']);
});

test.each([
  [{ is_valid: false }, 'TOKEN_EXPIRED'], [{ expires_at: 1 }, 'TOKEN_EXPIRED'],
  [{ data_access_expires_at: 1 }, 'TOKEN_EXPIRED'], [{ app_id: '9999' }, 'AUTHORIZATION_REQUIRED'],
  [{ user_id: '9999', type: 'USER' }, 'AUTHORIZATION_REQUIRED'], [{ type: 'PAGE' }, 'AUTHORIZATION_REQUIRED'],
  [{ scopes: ['instagram_basic'] }, 'INSUFFICIENT_PERMISSIONS'],
  [{ scopes: [...valid.scopes, 'instagram_content_publish'] }, 'INSUFFICIENT_PERMISSIONS'],
  [{ granular_scopes: [{scope: 'instagram_manage_messages'}] }, 'INSUFFICIENT_PERMISSIONS'],
  [{ expires_at: 'malformed' }, 'ERROR'],
])('rejects unusable token metadata before querying an Instagram profile (%j)', async (metadata, status) => {
  let requests = 0;
  const fetcher = async () => { requests++; return Response.json({ data: { ...valid, ...metadata } }); };
  await expect(inspectInstagramServerToken(target, 'v27.0', fetcher)).rejects.toMatchObject({ status });
  expect(requests).toBe(1);
});

test.each([
  ['data', { data: { is_valid: false, error: { code: 190, subcode: 463, message: 'do not expose' } } }, 200, 'TOKEN_EXPIRED'],
  ['top-level', { error: { code: 100, error_subcode: 33, message: 'do not expose', fbtrace_id: 'private' } }, 400, 'AUTHORIZATION_REQUIRED'],
])('separates Meta JSON errors at %s from HTTP transport status', async (location, payload, http, status) => {
  const safeError = instagramMetaError(payload);
  expect(safeError).toEqual({ location, code: http === 200 ? 190 : 100, subcode: http === 200 ? 463 : 33 });
  await expect(inspectInstagramServerToken(target, 'v27.0', async () => Response.json(payload, {status:http})))
    .rejects.toMatchObject({ status, reason: 'META_JSON_ERROR' });
});

test('reports malformed successful HTTP responses separately from invalid tokens', async () => {
  await expect(inspectInstagramServerToken(target, 'v27.0', async () => new Response('not json')))
    .rejects.toMatchObject({ status: 'ERROR', reason: 'MALFORMED_DEBUG_RESPONSE' });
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
