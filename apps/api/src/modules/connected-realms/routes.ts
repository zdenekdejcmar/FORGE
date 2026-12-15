import { randomUUID } from 'node:crypto';
import type { FastifyPluginAsync } from 'fastify';
import { and, desc, eq, gt, gte, isNull, lt, or } from 'drizzle-orm';
import { z } from 'zod';
import { connectedProviders, youtubeSlots, isYouTubeSlot, type ConnectedProvider, type ConnectedSnapshot, type ConnectionStatus, type ConnectionView, type LiveConnectionMetrics } from '@forge/domain';
import { forgeEnvironment } from '../../../../../packages/db/src/environment.js';
import { realmConnections, realmOauthFlows, realmSnapshots, users } from '../../../../../packages/db/src/schema.js';
import { AppError } from '../../shared/errors/http.js';
import { config } from '../../config/env.js';
import { credentialsSchema, discordAdapter, instagramAdapter, ProviderError, youtubeAdapter, type Adapter } from './providers.js';
import { instagramServerAdapter, instagramServerContext, instagramServerCredentials } from './instagram-server.js';
import { digest, encryptionKey, opaque, opaquePattern, openSealed, seal } from './security.js';

const providerName = z.enum(connectedProviders);
const flowSeconds = 600;
const retentionDays = 30;
export type ConnectedRealmOptions = { env?: NodeJS.ProcessEnv; fetcher?: typeof fetch };

function configuredUrl(value: string | undefined, path: string, httpsOnly = false) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (url.protocol !== 'https:' && (httpsOnly || !loopback || url.protocol !== 'http:')) return undefined;
    if (url.username || url.password || url.search || url.hash || url.pathname !== path) return undefined;
    return url;
  } catch {
    return undefined;
  }
}

function callbackPath(provider: ConnectedProvider) {
  return '/connected-realms/' + provider + '/callback';
}

function adapters(env: NodeJS.ProcessEnv, fetcher: typeof fetch, youtubeOauthAvailable: boolean, instagramOauthAvailable: boolean) {
  const result: Partial<Record<ConnectedProvider, Adapter>> = {};
  for (const slot of youtubeSlots) {
    const redirect = configuredUrl(slot === 'youtube' ? env.FORGE_YOUTUBE_REDIRECT_URI : env.FORGE_YOUTUBE_CZ_REDIRECT_URI, callbackPath(slot));
    const channelId = (slot === 'youtube' ? env.FORGE_YOUTUBE_EN_CHANNEL_ID : env.FORGE_YOUTUBE_CZ_CHANNEL_ID)?.trim();
    if (youtubeOauthAvailable && redirect && env.FORGE_YOUTUBE_CLIENT_ID && env.FORGE_YOUTUBE_CLIENT_SECRET &&
        (!channelId || /^UC[A-Za-z0-9_-]{22}$/.test(channelId))) {
      result[slot] = youtubeAdapter({ id:env.FORGE_YOUTUBE_CLIENT_ID, secret:env.FORGE_YOUTUBE_CLIENT_SECRET, redirect:redirect.href },
        fetcher,channelId || undefined);
    }
  }
  const instagramRedirect = configuredUrl(env.FORGE_INSTAGRAM_REDIRECT_URI, callbackPath('instagram'), true);
  if (!env.FORGE_INSTAGRAM_SERVER_CREDENTIALS && instagramOauthAvailable && instagramRedirect && env.FORGE_INSTAGRAM_APP_ID && env.FORGE_INSTAGRAM_APP_SECRET &&
      env.FORGE_INSTAGRAM_API_VERSION && /^v\d{1,2}\.\d$/.test(env.FORGE_INSTAGRAM_API_VERSION)) {
    result.instagram = instagramAdapter({ id: env.FORGE_INSTAGRAM_APP_ID,
      secret: env.FORGE_INSTAGRAM_APP_SECRET, redirect: instagramRedirect.href }, env.FORGE_INSTAGRAM_API_VERSION, fetcher);
  }
  if (env.FORGE_DISCORD_BOT_TOKEN && /^\d{17,20}$/.test(env.FORGE_DISCORD_GUILD_ID ?? '')) {
    result.discord = discordAdapter(env.FORGE_DISCORD_GUILD_ID!, env.FORGE_DISCORD_BOT_TOKEN, fetcher);
  }
  return result;
}

function failure(error: unknown): ConnectionStatus {
  return error instanceof ProviderError ? error.status : 'ERROR';
}

function flowCookie(provider: ConnectedProvider, browser: string, secure: boolean, maxAge: number) {
  return 'forge_flow_' + provider + '=' + browser + '; Path=' + callbackPath(provider) +
    '; Max-Age=' + maxAge + '; SameSite=Lax; HttpOnly' + (secure ? '; Secure' : '');
}

const connectedRealmRoutes: FastifyPluginAsync<ConnectedRealmOptions> = async (app, options) => {
  const env = options.env ?? forgeEnvironment();
  const ownerEmail = config.jwtSecret.length >= 24 ? env.FORGE_CONNECTED_OWNER_EMAIL?.trim() : undefined;
  const key = encryptionKey(env.FORGE_INTEGRATION_KEY);
  const web = configuredUrl(env.FORGE_CONNECTED_WEB_ORIGIN, '/');
  const instagramWeb = env.FORGE_INSTAGRAM_WEB_ORIGIN ? configuredUrl(env.FORGE_INSTAGRAM_WEB_ORIGIN, '/', true) : web;
  const webFor = (provider: ConnectedProvider) => provider === 'instagram' ? instagramWeb : web;
  const fetcher = options.fetcher ?? fetch;
  const available = ownerEmail ? adapters(env, fetcher, !!key && !!web, !!key && !!instagramWeb) : {};
  const instagramServerMode = !!env.FORGE_INSTAGRAM_SERVER_CREDENTIALS;
  if (instagramServerMode && ownerEmail && key && /^v\d{1,2}\.\d$/.test(env.FORGE_INSTAGRAM_API_VERSION ?? '')) {
    try {
      const credentials = instagramServerCredentials.parse(JSON.parse(openSealed(key, instagramServerContext(ownerEmail.toLowerCase()),
        env.FORGE_INSTAGRAM_SERVER_CREDENTIALS!)));
      available.instagram = instagramServerAdapter(credentials, env.FORGE_INSTAGRAM_API_VERSION!, fetcher);
    } catch { app.log.warn('Instagram server credentials could not be loaded'); }
  }
  const authenticated = { preHandler: app.authenticate };
  app.addHook('onRequest', async (_request, reply) => {
    reply.header('Cache-Control', 'no-store').header('Referrer-Policy', 'no-referrer');
  });

  const owner = (email: string) => !!ownerEmail && email === ownerEmail;
  const connection = (id: string, provider: ConnectedProvider) => and(eq(realmConnections.userId, id), eq(realmConnections.provider, provider));
  const flows = (id: string, provider: ConnectedProvider) => and(eq(realmOauthFlows.userId, id), eq(realmOauthFlows.provider, provider));
  const snapshots = (id: string, provider: ConnectedProvider) => and(eq(realmSnapshots.userId, id), eq(realmSnapshots.provider, provider));
  const retention = () => new Date(Date.now() - (retentionDays - 1) * 86400000).toISOString().slice(0, 10);
  const context = (id: string, provider: ConnectedProvider, purpose: string) => [id, provider, purpose].join('/');
  const params = z.object({ provider: providerName });
  const prune = () => app.db.delete(realmSnapshots).where(lt(realmSnapshots.day, retention()));
  if (Object.keys(available).length) {
    let maintenance: NodeJS.Timeout | undefined;
    app.addHook('onReady', async () => {
      await prune();
      maintenance = setInterval(() => {
        void prune().catch(() => app.log.warn('Connected Realms snapshot cleanup failed'));
      }, 3600000);
      maintenance.unref();
    });
    app.addHook('onClose', async () => clearInterval(maintenance));
  }

  async function view(userId: string, provider: ConnectedProvider): Promise<ConnectionView> {
    const [row] = await app.db.select({
      status: realmConnections.status, lastSync: realmConnections.lastSync, lastSyncAttempt: realmConnections.lastSyncAttempt,
      accountName: realmConnections.accountName, accountId: realmConnections.accountId,
    }).from(realmConnections).where(connection(userId, provider));
    const history = row?.accountId ? await app.db.select({ day: realmSnapshots.day, data: realmSnapshots.payload })
      .from(realmSnapshots).where(and(snapshots(userId, provider), eq(realmSnapshots.accountId, row.accountId), gte(realmSnapshots.day, retention())))
      .orderBy(desc(realmSnapshots.day)).limit(retentionDays) : [];
    return { provider, status: available[provider] ? (row?.status as ConnectionStatus | undefined) ?? 'DISCONNECTED' : 'NOT_CONFIGURED',
      ...(provider === 'instagram' && instagramServerMode ? { authorization: 'server-token' as const } : {}),
      accountName: row?.accountName ?? null, accountId:row?.accountId ?? null, lastSync: row?.lastSync?.toISOString() ?? null,
      lastSyncAttempt: row?.lastSyncAttempt?.toISOString() ?? null,
      snapshots: history.map(({ day, data }) => ({ day, data: data as ConnectedSnapshot })) };
  }

  app.get('/', authenticated, async (request) => {
    if (!owner(request.user!.email)) return connectedProviders.map((provider): ConnectionView => ({
      provider, status: 'NOT_CONFIGURED', accountName: null, lastSync: null, snapshots: [],
    }));
    return Promise.all(connectedProviders.map((provider) => view(request.user!.id, provider)));
  });

  app.get('/:provider/live', authenticated, async (request): Promise<LiveConnectionMetrics> => {
    const { provider } = params.parse(request.params);
    const { id, email } = request.user!;
    const adapter = owner(email) ? available[provider] : undefined;
    if (!adapter) throw new AppError('NOT_CONFIGURED', 'Integrace tohoto účtu není nastavená.', 409);

    const [row] = await app.db.select().from(realmConnections).where(connection(id, provider));
    if (!row?.accountId || row.status === 'AUTHORIZATION_REQUIRED') {
      throw new AppError('AUTHORIZATION_REQUIRED', 'Nejdřív autorizuj a synchronizuj tento účet.', 409);
    }
    if (row.operationUntil && row.operationUntil.getTime() > Date.now()) {
      throw new AppError('SYNC_IN_PROGRESS', 'Předchozí kontrola ještě běží. Zkus to za chvíli.', 409);
    }

    let data: ConnectedSnapshot;
    try {
      let access: string | undefined;
      if (adapter.oauth) {
        if (!key || !row.credentials) throw new ProviderError('TOKEN_EXPIRED');
        const grant = credentialsSchema.parse(JSON.parse(openSealed(key, context(id, provider, 'token'), row.credentials)));
        if (Date.now() >= grant.expiresAt) throw new ProviderError('TOKEN_EXPIRED');
        access = grant.access;
      }
      data = await adapter.read(access, {metricsOnly:true});
    } catch (error) {
      const status = failure(error);
      const message = status === 'TOKEN_EXPIRED'
        ? 'Platnost přístupu vypršela. Synchronizace může přístup obnovit.'
        : status === 'RATE_LIMITED' ? 'Služba omezila počet požadavků. Zkus to později.'
          : 'Živé údaje se nepodařilo načíst. Poslední uložený snímek je dále dostupný.';
      throw new AppError(status, message, status === 'RATE_LIMITED' ? 429 : 409);
    }

    const [current] = await app.db.select({revision:realmConnections.revision}).from(realmConnections).where(connection(id, provider));
    if (data.accountId !== row.accountId || current?.revision !== row.revision) {
      throw new AppError('CHANNEL_MISMATCH', 'Připojený účet se změnil. Zkontroluj jeho nastavení.', 409);
    }
    return {accountId:data.accountId, checkedAt:new Date().toISOString(), metrics:data.metrics, advisory:data.advisory};
  });

  app.post('/:provider/authorize', authenticated, async (request, reply) => {
    const { provider } = params.parse(request.params);
    const web = webFor(provider);
    const oauth = owner(request.user!.email) ? available[provider]?.oauth : undefined;
    if (!oauth || !web || !key || request.headers.origin !== web.origin) {
      throw new AppError('NOT_CONFIGURED', 'Zkontroluj konfiguraci oznamovanou v průvodci.', 409);
    }
    const userId = request.user!.id;
    const state = opaque();
    const browser = opaque();
    const verifier = opaque();
    const revision = randomUUID();
    await app.db.transaction(async (tx) => {
      const stateFields = { status: 'AUTHORIZATION_REQUIRED' as const, revision, credentials: null, operationUntil: null };
      await tx.insert(realmConnections).values({ userId, provider, ...stateFields })
        .onConflictDoUpdate({ target: [realmConnections.userId, realmConnections.provider], set: stateFields });
      const fields = { revision, stateDigest: digest(state), browserDigest: digest(browser),
        verifier: seal(key, context(userId, provider, 'state'), verifier),
        expiresAt: new Date(Date.now() + flowSeconds * 1000) };
      await tx.delete(realmOauthFlows).where(lt(realmOauthFlows.expiresAt, new Date()));
      await tx.insert(realmOauthFlows).values({ userId, provider, ...fields })
        .onConflictDoUpdate({ target: [realmOauthFlows.userId, realmOauthFlows.provider], set: fields });
    });
    reply.header('Set-Cookie', flowCookie(provider, browser, oauth.redirect.startsWith('https:'), flowSeconds));
    return { url: oauth.authorization(state, digest(verifier)) };
  });

  app.get('/:provider/callback', async (request, reply) => {
    const { provider } = params.parse(request.params);
    const web = webFor(provider);
    const oauth = available[provider]?.oauth;
    if (!oauth || !web || !key) return reply.code(404).send({ error: 'NOT_CONFIGURED' });
    const query = request.query as { state?: unknown; code?: unknown };
    const browser = request.headers.cookie?.split('; ').find((cookie) => cookie.startsWith('forge_flow_' + provider + '='))
      ?.split('=')[1];
    if (typeof query.state !== 'string' || !opaquePattern.test(query.state) || !browser || !opaquePattern.test(browser)) {
      return reply.code(400).send({ error: 'INVALID_STATE' });
    }
    const [flow] = await app.db.delete(realmOauthFlows).where(and(
      eq(realmOauthFlows.provider, provider), eq(realmOauthFlows.stateDigest, digest(query.state)),
      eq(realmOauthFlows.browserDigest, digest(browser)), gt(realmOauthFlows.expiresAt, new Date()),
    )).returning();
    if (!flow) return reply.code(400).send({ error: 'INVALID_STATE' });
    reply.header('Set-Cookie', flowCookie(provider, '', oauth.redirect.startsWith('https:'), 0));
    const sameRevision = and(connection(flow.userId, provider), eq(realmConnections.revision, flow.revision));
    if (typeof query.code === 'string' && query.code.length > 0 && query.code.length < 4096) {
      try {
        const verifier = openSealed(key, context(flow.userId, provider, 'state'), flow.verifier);
        const credential = await oauth.exchange(query.code, verifier);
        await app.db.update(realmConnections).set({ credentials: seal(key, context(flow.userId, provider, 'token'), JSON.stringify(credential)),
          status: 'CONNECTED' }).where(sameRevision);
      } catch (error) {
        await app.db.update(realmConnections).set({ status: failure(error) }).where(sameRevision);
      }
    }
    return reply.redirect(new URL('/integrations#' + provider, web).href, 303);
  });

  app.post('/:provider/:operation', authenticated, async (request) => {
    const { provider, operation } = params.extend({ operation: z.enum(['test', 'sync', 'disconnect']) }).parse(request.params);
    const { id, email } = request.user!;
    if (!owner(email)) throw new AppError('NOT_CONFIGURED', 'Integrace tohoto účtu není nastavená.', 409);
    if (operation === 'disconnect') {
      await app.db.transaction(async (tx) => {
        await tx.delete(realmConnections).where(connection(id, provider));
        await tx.delete(realmOauthFlows).where(flows(id, provider));
        await tx.delete(realmSnapshots).where(snapshots(id, provider));
      });
      return view(id, provider);
    }
    const adapter = available[provider];
    if (!adapter) return view(id, provider);
    await app.db.insert(realmConnections).values({ userId: id, provider, status: 'DISCONNECTED' })
      .onConflictDoNothing();
    const [row] = await app.db.select().from(realmConnections).where(connection(id, provider));
    if (!row || (adapter.oauth && row.status === 'AUTHORIZATION_REQUIRED')) return view(id, provider);
    const revision = randomUUID();
    const attempt = new Date();
    const [claimed] = await app.db.update(realmConnections).set({
      revision, operationUntil: new Date(attempt.getTime() + 40000),
      ...(operation === 'sync' ? { lastSyncAttempt: attempt } : {}),
    })
      .where(and(connection(id, provider), eq(realmConnections.revision, row.revision),
        or(isNull(realmConnections.operationUntil), lt(realmConnections.operationUntil, attempt)))).returning();
    if (!claimed) throw new AppError('SYNC_IN_PROGRESS', 'Předchozí kontrola ještě běží. Zkus to za chvíli.', 409);
    const sameRevision = and(connection(id, provider), eq(realmConnections.revision, revision));
    let encrypted = row.credentials;
    try {
      let access: string | undefined;
      if (adapter.oauth) {
        if (!key || !encrypted) throw new ProviderError('AUTHORIZATION_REQUIRED');
        const tokenContext = context(id, provider, 'token');
        let credential = credentialsSchema.parse(JSON.parse(openSealed(key, tokenContext, encrypted)));
        const early = provider === 'instagram' ? 3 * 86400000 : 60000;
        if (Date.now() + early >= credential.expiresAt) {
          credential = await adapter.oauth.refresh(credential);
          encrypted = seal(key, tokenContext, JSON.stringify(credential));
        }
        access = credential.access;
      }
      const data = await adapter.read(access);
      await app.db.transaction(async (tx) => {
        const syncing = operation === 'sync';
        const now = new Date();
        const day = now.toISOString().slice(0, 10);
        if (isYouTubeSlot(provider)) {
          await tx.select({id:users.id}).from(users).where(eq(users.id,id)).for('update');
          const otherSlot = provider === 'youtube' ? 'youtube-cz' : 'youtube';
          const [other] = await tx.select({channel:realmConnections.accountId}).from(realmConnections).where(connection(id,otherSlot));
          if (other?.channel === data.accountId) throw new ProviderError('CHANNEL_ALREADY_CONNECTED');
        }
        const [updated] = await tx.update(realmConnections).set({
          credentials: encrypted, status: data.advisory ?? 'CONNECTED', operationUntil: null,
          ...(syncing || isYouTubeSlot(provider) ? { accountName:data.accountName, accountId:data.accountId } : {}),
          ...(syncing ? { lastSync:now } : row.accountId !== data.accountId && isYouTubeSlot(provider) ? {lastSync:null} : {}),
        }).where(sameRevision).returning({ id: realmConnections.userId });
        if (!updated) return;
        if ((syncing || isYouTubeSlot(provider)) && row.accountId && row.accountId !== data.accountId &&
            !(provider === 'instagram' && instagramServerMode)) {
          await tx.delete(realmSnapshots).where(snapshots(id, provider));
        }
        if (!syncing) return;
        await tx.insert(realmSnapshots).values({ userId: id, provider, accountId: data.accountId, day, payload: data })
          .onConflictDoUpdate({ target: [realmSnapshots.userId, realmSnapshots.provider, realmSnapshots.accountId, realmSnapshots.day],
            set: { payload: data } });
      });
    } catch (error) {
      await app.db.transaction(async (tx) => {
        const status = failure(error);
        const expired = status === 'TOKEN_EXPIRED' && isYouTubeSlot(provider);
        await tx.update(realmConnections).set({
          status, operationUntil: null, credentials: expired ? null : encrypted,
        }).where(sameRevision);
      });
    }
    return view(id, provider);
  });
};

export default connectedRealmRoutes;
