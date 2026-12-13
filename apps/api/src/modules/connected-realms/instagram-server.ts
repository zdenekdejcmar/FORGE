import { createHmac } from 'node:crypto';
import { z } from 'zod';
import type { ConnectedSnapshot } from '@forge/domain';
import { type Adapter, instagramImage, json, metrics, ProviderError, readInstagramContent, url } from './providers.js';

const permissionNames = ['instagram_basic', 'instagram_manage_insights'] as const;
const numericId = z.string().regex(/^[0-9]+$/);
const tokenValue = z.string().regex(/^[A-Za-z0-9._~-]+$/);
const expiration = z.number().int().nonnegative().max(253402300799);
const instagramTarget = z.object({ accountId: numericId, username: z.string().regex(/^[A-Za-z0-9._]{1,30}$/) });
const secrets = z.object({ access: tokenValue, appSecret: z.string().regex(/^[A-Za-z0-9]+$/).max(256) });

export const instagramServerInput = instagramTarget.merge(secrets).extend({ appId: numericId, systemUserId: numericId });
export const instagramServerCredentials = instagramTarget.merge(secrets).extend({
  expiresAt: expiration, dataAccessExpiresAt: expiration.optional(),
});
export const instagramServerContext = (ownerEmail: string) => 'connected-realms/instagram/server-token/' + ownerEmail;
type Credentials = z.infer<typeof instagramServerCredentials>;

const graphEnvelope = z.object({ error: z.record(z.unknown()).optional().catch(undefined), data: z.record(z.unknown()).optional().catch(undefined) });
const wireId = z.union([numericId, z.number().int().positive().max(Number.MAX_SAFE_INTEGER).transform(String)]);
const wireExpiration = z.union([expiration, numericId.transform(Number).pipe(expiration)]);
const tokenDebug = z.object({
  app_id: wireId.optional().catch(undefined), user_id: wireId.optional().catch(undefined),
  type: z.string().optional().catch(undefined), is_valid: z.boolean().optional().catch(undefined),
  expires_at: wireExpiration.optional().catch(undefined), data_access_expires_at: wireExpiration.nullish().catch(undefined),
  scopes: z.array(z.string()).optional().catch(undefined), granular_scopes: z.array(z.object({
    scope: z.string(), target_ids: z.array(z.unknown()).nullish(),
  })).nullish().catch(undefined),
});
const allowedPermissions = new Set<string>([...permissionNames, 'public_profile']);
type SafeInspection = {
  isValid?: boolean; appIdMatches?: boolean; systemUserIdMatches?: boolean; tokenType: string;
  scopes?: string[]; extraScopeCount?: number; expiresAt?: number; dataAccessExpiresAt?: number;
  granularScopes?: { scope: string; target: 'not-listed' | 'account-listed' | 'account-not-listed' | 'unrecognized' }[];
};

export function instagramMetaError(value: unknown) {
  const parsed = graphEnvelope.safeParse(value);
  if (!parsed.success) return undefined;
  const nested = graphEnvelope.safeParse(parsed.data.data);
  const error = parsed.data.error ?? (nested.success ? nested.data.error : undefined);
  if (!error) return undefined;
  const safeCode = (code: unknown) => typeof code === 'number' && Number.isSafeInteger(code) && code >= 0 ? code : undefined;
  return { location: parsed.data.error ? 'top-level' : 'data', code: safeCode(error.code),
    subcode: safeCode(error.error_subcode) ?? safeCode(error.subcode) };
}

export class InstagramInspectionError extends ProviderError {
  constructor(status: ProviderError['status'], readonly reason: string, readonly inspection?: SafeInspection) { super(status); }
}
const instagramProfile = z.object({
  id: numericId, username: z.string(), followers_count: z.unknown(), media_count: z.unknown(), profile_picture_url: z.unknown(),
});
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
    async read(_token, options) {
      expiryCheck(credentials);
      const profile = instagramProfile.safeParse(await json(fetcher, url(graph + '/' + accountId, {
        fields: 'id,username,followers_count,media_count,profile_picture_url', ...proof,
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
        icon: instagramImage(profile.data.profile_picture_url),
        metrics: metrics([
          ['Sledující', profile.data.followers_count], ['Příspěvky', profile.data.media_count],
          ['Dosah za 7 dní', insights.data.data.find(item => item.name === 'reach')?.total_value?.value],
          ['Zhlédnutí za 7 dní', insights.data.data.find(item => item.name === 'views')?.total_value?.value],
        ]),
      };
      if (!options?.metricsOnly) await readInstagramContent(snapshot, fetcher, graph, accountId, authorization, proof);
      return snapshot;
    },
  };
}

export async function inspectInstagramServerToken(input: z.infer<typeof instagramServerInput>, version: string, fetcher: typeof fetch) {
  const { access, appSecret, appId, systemUserId, accountId, username } = input;
  const response = await fetcher(url('https://graph.facebook.com/' + version + '/debug_token', { input_token: access }), {
    headers: { Authorization: 'Bearer ' + appId + '|' + appSecret }, redirect: 'error', signal: AbortSignal.timeout(6000),
  });
  const payload: unknown = await response.json().catch(() => undefined);
  const envelope = graphEnvelope.safeParse(payload);
  const rawData = envelope.success ? envelope.data.data : undefined;
  const token = tokenDebug.parse(rawData ?? {});
  const normalizedType = token.type?.trim().toUpperCase().replace(/[\s-]+/g, '_');
  const tokenType = normalizedType === 'SYSTEM_USER' || normalizedType === 'USER' || normalizedType === 'APP' || normalizedType === 'PAGE'
    ? normalizedType : token.type === undefined ? 'MISSING' : 'OTHER';
  const granted = new Set([...(token.scopes ?? []), ...(token.granular_scopes ?? []).map(({scope}) => scope)]);
  const inspection: SafeInspection = {
    isValid: token.is_valid, appIdMatches: token.app_id === undefined ? undefined : token.app_id === appId,
    systemUserIdMatches: token.user_id === undefined ? undefined : token.user_id === systemUserId, tokenType,
    scopes: token.scopes?.filter(scope => allowedPermissions.has(scope)),
    extraScopeCount: token.scopes === undefined ? undefined : [...granted].filter(scope => !allowedPermissions.has(scope)).length,
    expiresAt: token.expires_at, dataAccessExpiresAt: token.data_access_expires_at ?? undefined,
    granularScopes: token.granular_scopes?.filter(({scope}) => allowedPermissions.has(scope)).map(({scope, target_ids}) => ({
      scope, target: !target_ids ? 'not-listed' : target_ids.some(target => target === accountId) ? 'account-listed' :
        target_ids.some(target => !wireId.safeParse(target).success) ? 'unrecognized' : 'account-not-listed',
    })),
  };
  const fail = (status: ProviderError['status'], reason: string): never => {
    throw new InstagramInspectionError(status, reason, inspection);
  };
  const graphError = instagramMetaError(payload);
  if (graphError) fail(graphError.code === 190 || token.is_valid === false ? 'TOKEN_EXPIRED' : 'AUTHORIZATION_REQUIRED', 'META_JSON_ERROR');
  if (!response.ok) fail('AUTHORIZATION_REQUIRED', 'META_HTTP_ERROR');
  if (!rawData || token.is_valid === undefined) return fail('ERROR', 'MALFORMED_DEBUG_RESPONSE');
  if (!token.is_valid) fail('TOKEN_EXPIRED', 'TOKEN_INVALID');
  if (!token.app_id || !token.user_id || token.expires_at === undefined || !token.scopes ||
      (rawData.granular_scopes != null && token.granular_scopes === undefined) ||
      (rawData.data_access_expires_at != null && token.data_access_expires_at === undefined)) {
    return fail('ERROR', 'INCOMPLETE_TOKEN_METADATA');
  }
  if (!inspection.appIdMatches) fail('AUTHORIZATION_REQUIRED', 'META_APP_ID_MISMATCH');
  if (tokenType !== 'SYSTEM_USER' && tokenType !== 'USER') fail('AUTHORIZATION_REQUIRED', 'UNEXPECTED_TOKEN_TYPE');
  // Meta reports an app-scoped ID here for system users. It can differ from the canonical Business Settings ID.
  // Only an explicit SYSTEM_USER type can proceed without the canonical match, and only to the pinned account.
  if (tokenType === 'USER' && !inspection.systemUserIdMatches) fail('AUTHORIZATION_REQUIRED', 'SYSTEM_USER_NOT_CONFIRMED');
  const scopes = token.scopes;
  if (permissionNames.some(scope => !scopes.includes(scope)) || inspection.extraScopeCount) {
    fail('INSUFFICIENT_PERMISSIONS', 'SCOPE_MISMATCH');
  }
  const credentials = { access, appSecret, accountId, username, expiresAt: token.expires_at, dataAccessExpiresAt: token.data_access_expires_at ?? undefined };
  try { expiryCheck(credentials); }
  catch { fail('TOKEN_EXPIRED', 'TOKEN_OR_DATA_EXPIRED'); }
  try {
    const snapshot = await instagramServerAdapter(credentials, version, fetcher).read();
    return { credentials, snapshot, scopes: permissionNames, inspection };
  } catch (error) {
    return fail(error instanceof ProviderError ? error.status : 'ERROR', 'INSTAGRAM_ACCOUNT_READ_FAILED');
  }
}
