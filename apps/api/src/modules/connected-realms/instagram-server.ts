import { createHmac } from 'node:crypto';
import { z } from 'zod';
import type { ConnectedSnapshot } from '@forge/domain';
import { type Adapter, json, metrics, ProviderError, readInstagramContent, url } from './providers.js';

const permissionNames = ['instagram_basic', 'instagram_manage_insights'] as const;
const numericId = z.string().regex(/^[0-9]+$/);
const tokenValue = z.string().regex(/^[A-Za-z0-9._~-]+$/).max(4096);
const expiration = z.number().int().nonnegative().max(253402300799);
const instagramTarget = z.object({ accountId: numericId, username: z.string().regex(/^[A-Za-z0-9._]{1,30}$/) });
const secrets = z.object({ access: tokenValue, appSecret: z.string().regex(/^[A-Za-z0-9]+$/).max(256) });

export const instagramServerInput = instagramTarget.merge(secrets).extend({ appId: numericId, systemUserId: numericId });
export const instagramServerCredentials = instagramTarget.merge(secrets).extend({
  expiresAt: expiration, dataAccessExpiresAt: expiration.optional(),
});
export const instagramServerContext = (ownerEmail: string) => 'connected-realms/instagram/server-token/' + ownerEmail;
type Credentials = z.infer<typeof instagramServerCredentials>;

const tokenDebug = z.object({ data: z.object({
  app_id: numericId, user_id: numericId, type: z.string().optional(), is_valid: z.boolean(),
  expires_at: expiration, data_access_expires_at: expiration.optional(), scopes: z.array(z.string()),
}) });
const instagramProfile = z.object({ id: numericId, username: z.string(), followers_count: z.unknown(), media_count: z.unknown() });
const accountInsights = z.object({ data: z.array(z.object({
  name: z.string(), total_value: z.object({ value: z.unknown() }).optional(),
})) });

function expiryCheck({ expiresAt, dataAccessExpiresAt }: Credentials) {
  if ([expiresAt, dataAccessExpiresAt].some(value => value && Date.now() >= value * 1000)) {
    throw new ProviderError('TOKEN_EXPIRED');
  }
}

export function instagramServerAdapter(credentials: Credentials, version: string, fetcher: typeof fetch): Adapter {
  const { access, appSecret, accountId, username } = credentials;
  const graph = 'https://graph.facebook.com/' + version;
  const authorization = { headers: { Authorization: 'Bearer ' + access } };
  const proof = { appsecret_proof: createHmac('sha256', appSecret).update(access).digest('hex') };

  return {
    async read() {
      expiryCheck(credentials);
      const profile = instagramProfile.safeParse(await json(fetcher, url(graph + '/' + accountId, {
        fields: 'id,username,followers_count,media_count', ...proof,
      }), authorization));
      if (!profile.success || profile.data.id !== accountId || profile.data.username.toLowerCase() !== username.toLowerCase()) {
        throw new ProviderError('INSUFFICIENT_PERMISSIONS');
      }

      const today = new Date().toISOString().slice(0, 10);
      const until = Date.parse(today + 'T00:00:00Z') / 1000;
      const since = until - 7 * 86400;
      const insights = accountInsights.safeParse(await json(fetcher, url(graph + '/' + accountId + '/insights', {
        metric: 'reach,views', period: 'day', metric_type: 'total_value', since: String(since), until: String(until), ...proof,
      }), authorization));
      if (!insights.success) throw new ProviderError('ERROR');

      const snapshot: ConnectedSnapshot = {
        accountId, accountName: '@' + profile.data.username,
        metrics: metrics([
          ['Sledující', profile.data.followers_count], ['Příspěvky', profile.data.media_count],
          ['Dosah za 7 dní', insights.data.data.find(item => item.name === 'reach')?.total_value?.value],
          ['Zhlédnutí za 7 dní', insights.data.data.find(item => item.name === 'views')?.total_value?.value],
        ]),
      };
      await readInstagramContent(snapshot, fetcher, graph, accountId, authorization, proof);
      return snapshot;
    },
  };
}

export async function inspectInstagramServerToken(input: z.infer<typeof instagramServerInput>, version: string, fetcher: typeof fetch) {
  const { access, appSecret, appId, systemUserId, accountId, username } = input;
  const result = tokenDebug.safeParse(await json(fetcher,
    url('https://graph.facebook.com/' + version + '/debug_token', { input_token: access }),
    { headers: { Authorization: 'Bearer ' + appId + '|' + appSecret } }));
  if (!result.success || !result.data.data.is_valid) throw new ProviderError('TOKEN_EXPIRED');
  const token = result.data.data;
  if (token.app_id !== appId || token.user_id !== systemUserId || (token.type && !['USER', 'SYSTEM_USER'].includes(token.type))) {
    throw new ProviderError('AUTHORIZATION_REQUIRED');
  }
  const allowed = new Set<string>([...permissionNames, 'public_profile']);
  if (permissionNames.some(scope => !token.scopes.includes(scope)) || token.scopes.some(scope => !allowed.has(scope))) {
    throw new ProviderError('INSUFFICIENT_PERMISSIONS');
  }
  const credentials = { access, appSecret, accountId, username, expiresAt: token.expires_at, dataAccessExpiresAt: token.data_access_expires_at };
  expiryCheck(credentials);
  const snapshot = await instagramServerAdapter(credentials, version, fetcher).read();
  return { credentials, snapshot, scopes: permissionNames };
}
