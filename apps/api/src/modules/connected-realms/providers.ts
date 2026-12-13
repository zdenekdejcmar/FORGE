import { z } from 'zod';
import type { AnalyticsReport, ConnectedSnapshot, ConnectionStatus, Metric } from '@forge/domain';

const accessToken = z.object({
  access_token: z.string().min(1), expires_in: z.number().positive().optional(),
  refresh_token: z.string().min(1).optional(),
});
export const credentialsSchema = z.object({ access: z.string(), refresh: z.string().optional(), expiresAt: z.number() });
export type Credentials = z.infer<typeof credentialsSchema>;
type Client = { id: string; secret: string; redirect: string };
export type Adapter = {
  read(token?: string, options?: { metricsOnly?: boolean }): Promise<ConnectedSnapshot>;
  oauth?: {
    redirect: string;
    authorization(state: string, challenge: string): string;
    exchange(code: string, verifier: string): Promise<Credentials>;
    refresh(credentials: Credentials): Promise<Credentials>;
  };
};

export class ProviderError extends Error {
  constructor(readonly status: ConnectionStatus) { super(status); }
}

export function url(base: string, query: Record<string, string>) {
  const result = new URL(base);
  result.search = new URLSearchParams(query).toString();
  return result.toString();
}

export async function json<T>(fetcher: typeof fetch, endpoint: string, options: RequestInit = {}, tokenExchange = false): Promise<T> {
  try {
    const response = await fetcher(endpoint, { ...options, redirect: 'error', signal: AbortSignal.timeout(6000) });
    if (response.ok) return await response.json() as T;
    const detail = await response.json().catch(() => undefined);
    const reason = detail?.error?.errors?.[0]?.reason;
    if (response.status === 429 || detail?.error?.code === 4 || detail?.error?.code === 613 ||
        ['quotaExceeded', 'rateLimitExceeded', 'dailyLimitExceeded', 'userRateLimitExceeded'].includes(reason)) {
      throw new ProviderError('RATE_LIMITED');
    }
    if (detail?.error === 'invalid_grant' || detail?.error?.code === 190 || response.status === 401) {
      throw new ProviderError('TOKEN_EXPIRED');
    }
    if ([403, 404].includes(response.status)) throw new ProviderError('INSUFFICIENT_PERMISSIONS');
    if (tokenExchange && response.status === 400) throw new ProviderError('AUTHORIZATION_REQUIRED');
    throw new ProviderError('ERROR');
  } catch (error) {
    throw error instanceof ProviderError ? error : new ProviderError('ERROR');
  }
}

function bearer(access: string | undefined) {
  if (!access) throw new ProviderError('AUTHORIZATION_REQUIRED');
  return { headers: { Authorization: 'Bearer ' + access } };
}

function tokenResult(response: unknown, previous?: Credentials): Credentials {
  const parsed = accessToken.parse(response);
  return {
    access: parsed.access_token,
    refresh: parsed.refresh_token ?? previous?.refresh,
    expiresAt: Date.now() + (parsed.expires_in ?? 3600) * 1000,
  };
}

export function metrics(values: [string, unknown, string?][]): Metric[] {
  return values.flatMap(([name, value, unit]) => {
    if (typeof value !== 'number' && (typeof value !== 'string' || value.trim() === '')) return [];
    const numeric = Number(value);
    return Number.isFinite(numeric) && numeric >= 0 ? [{ name, value: numeric, unit }] : [];
  });
}

type YouTubeItem = {
  id: string;
  snippet: { title: string; publishedAt?: string; thumbnails?: { default?: {url?: string} } };
  statistics: Record<string, string | boolean>;
  contentDetails: { relatedPlaylists?: { uploads?: string }; videoId?: string };
};
type Page<T> = { items?: T[]; data?: T[] };

function youtubeImage(value?: string) {
  if (!value || !URL.canParse(value)) return undefined;
  const image = new URL(value);
  if (image.protocol !== 'https:' || image.username || image.password || image.port || image.search || image.hash) return undefined;
  if (['i.ytimg.com', 'yt3.ggpht.com', 'yt3.googleusercontent.com'].includes(image.hostname)) return image.href;
}

export function youtubeAdapter(client: Client, fetcher: typeof fetch, expectedChannelId?: string): Adapter {
  const scope = 'https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/yt-analytics.readonly';
  const tokens = (form: Record<string, string>) => json(fetcher, 'https://oauth2.googleapis.com/token', {
    method: 'POST', body: new URLSearchParams({ client_id: client.id, client_secret: client.secret, ...form }),
  }, true);
  const data = (resource: string, params: Record<string, string>, access?: string) =>
    json<Page<YouTubeItem>>(fetcher, url('https://www.googleapis.com/youtube/v3/' + resource, params), bearer(access));
  return {
    oauth: {
      redirect: client.redirect,
      authorization: (state, challenge) => url('https://accounts.google.com/o/oauth2/v2/auth', {
        client_id: client.id, redirect_uri: client.redirect, scope, state, response_type: 'code',
        access_type: 'offline', prompt: 'consent', code_challenge: challenge, code_challenge_method: 'S256',
      }),
      exchange: async (code, verifier) => tokenResult(await tokens({
        code, code_verifier: verifier, grant_type: 'authorization_code', redirect_uri: client.redirect,
      })),
      refresh: async (previous) => {
        if (!previous.refresh) throw new ProviderError('TOKEN_EXPIRED');
        return tokenResult(await tokens({ grant_type: 'refresh_token', refresh_token: previous.refresh }), previous);
      },
    },
    async read(access, options) {
      const channels = await data('channels', { part: 'snippet,statistics,contentDetails', mine: 'true' }, access);
      const channel = expectedChannelId ? channels.items?.find(({id})=>id===expectedChannelId)
        : channels.items?.length===1 ? channels.items[0] : undefined;
      if (!channel && channels.items?.length) throw new ProviderError('CHANNEL_MISMATCH');
      if (!channel) throw new ProviderError('INSUFFICIENT_PERMISSIONS');
      const uploads = channel.contentDetails.relatedPlaylists?.uploads;
      const snapshot: ConnectedSnapshot = {
        accountId: channel.id, accountName: channel.snippet.title,
        icon: youtubeImage(channel.snippet.thumbnails?.default?.url),
        metrics: metrics([
          ['Odběratelé', channel.statistics.hiddenSubscriberCount ? undefined : channel.statistics.subscriberCount],
          ['Zhlédnutí kanálu', channel.statistics.viewCount], ['Videa', channel.statistics.videoCount],
        ]),
      };
      if (options?.metricsOnly) return snapshot;
      const requestTime = Date.now();
      const dayAgo = (days: number) => new Date(requestTime - days * 86400000).toISOString().slice(0, 10);
      const to = dayAgo(1);
      const from = dayAgo(30);
      const analytics = (params: Record<string, string>, startDate = from, endDate = to) => json<{ rows?: number[][] }>(fetcher,
        url('https://youtubeanalytics.googleapis.com/v2/reports', {
          ids: 'channel==' + channel.id, startDate, endDate, ...params,
        }), bearer(access));
      const queryReport = async (start: string, end: string): Promise<AnalyticsReport | undefined> => {
        const result = await analytics({ metrics: 'views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,subscribersGained,subscribersLost' },start,end);
        const row = result.rows?.[0];
        if (row) return { from:start, to:end, metrics: metrics([
          ['Zhlédnutí', row[0]], ['Doba sledování', row[1], 'min'], ['Průměrná doba sledování', row[2], 's'],
          ['Průměrná zhlédnutá část', row[3], '%'],
          ['Získaní odběratelé', row[4]], ['Ztracení odběratelé', row[5]],
        ]) };
      };
      const report = async () => { snapshot.report = await queryReport(from,to); };
      const periodReports = async () => {
        const periods: NonNullable<ConnectedSnapshot['periods']> = {};
        await Promise.all(([7,30,90] as const).map(async (days) => {
          const [current,previous] = await Promise.allSettled([
            days === 30 ? Promise.resolve(snapshot.report) : queryReport(dayAgo(days),to),
            queryReport(dayAgo(days*2),dayAgo(days+1)),
          ]);
          const currentReport = current.status === 'fulfilled' ? current.value : undefined;
          const previousReport = previous.status === 'fulfilled' ? previous.value : undefined;
          if (currentReport || previousReport) periods[days] = {current:currentReport,previous:previousReport};
        }));
        if (Object.keys(periods).length) snapshot.periods = periods;
      };
      const videos = async () => {
        if (!uploads) return;
        const page = await data('playlistItems', { part: 'contentDetails', playlistId: uploads, maxResults: '20' }, access);
        const ids = page.items?.flatMap((item) => item.contentDetails.videoId ?? []) ?? [];
        if (!ids.length) return;
        const result = await data('videos', { part: 'snippet,statistics', id: ids.join(',') }, access);
        snapshot.items = result.items?.map((item) => ({
          id: item.id, title: item.snippet.title, publishedAt: item.snippet.publishedAt,
          url: url('https://www.youtube.com/watch', { v: item.id }),
          thumbnail: youtubeImage(item.snippet.thumbnails?.default?.url),
          metrics: metrics([['Zhlédnutí', item.statistics.viewCount], ['Lajky', item.statistics.likeCount], ['Komentáře', item.statistics.commentCount]]),
        }));
      };
      const results = await Promise.allSettled([report(), videos()]);
      const rejected = results.find((result) => result.status === 'rejected');
      if (rejected) snapshot.advisory = rejected.reason instanceof ProviderError ? rejected.reason.status : 'ERROR';
      if (snapshot.report) await periodReports();
      if (!snapshot.advisory && snapshot.report && snapshot.items?.length) {
        const samples = await Promise.allSettled(snapshot.items.slice(0, 3).map(async (item) => {
          const result = await analytics({ dimensions: 'elapsedVideoTimeRatio', metrics: 'audienceWatchRatio',
            filters: 'video==' + item.id });
          const segments = (result.rows ?? []).flatMap(([position, watchRatio]) =>
            [0.25, 0.5, 0.75, 1].includes(position) && Number.isFinite(watchRatio) && watchRatio >= 0
              ? [{ position, watchRatio }] : []);
          if (segments.length) item.retention = { from, to, segments };
        }));
        const failed = samples.find((result) => result.status === 'rejected');
        if (failed) snapshot.advisory = failed.reason instanceof ProviderError ? failed.reason.status : 'ERROR';
      }
      return snapshot;
    },
  };
}

type InstagramMedia = {
  id: string; media_type: string; media_product_type?: string; caption?: string;
  permalink?: string; timestamp?: string; like_count?: number; comments_count?: number;
  media_url?: string; thumbnail_url?: string;
};

export function instagramImage(value: unknown) {
  if (typeof value !== 'string' || value.length > 4096 || !URL.canParse(value)) return undefined;
  const image = new URL(value);
  if (image.protocol !== 'https:' || image.username || image.password || image.port || image.hash) return undefined;
  if (!image.hostname.endsWith('.cdninstagram.com') && !image.hostname.endsWith('.fbcdn.net')) return undefined;
  if ([...image.searchParams.keys()].some((key) => /token|secret|proof|password|authorization|credential/i.test(key))) return undefined;
  return image.href;
}

function instagramPermalink(value: unknown) {
  if (typeof value !== 'string' || !URL.canParse(value)) return undefined;
  const link = new URL(value);
  if (link.protocol !== 'https:' || !['instagram.com', 'www.instagram.com'].includes(link.hostname) ||
      link.username || link.password || link.port || !/^\/(?:p|reels?|tv)\/[A-Za-z0-9_-]+\/?$/.test(link.pathname)) return undefined;
  return link.origin + link.pathname;
}

type InstagramInsight = { name: string; values?: { value: number }[]; total_value?: { value: number } };

function instagramMediaMetrics(data: InstagramInsight[] | undefined, names: Record<string, string>) {
  return metrics((data ?? []).flatMap((metric): [string, unknown][] => Object.prototype.hasOwnProperty.call(names, metric.name)
    ? [[names[metric.name]!, metric.total_value?.value ?? metric.values?.[0]?.value]] : []));
}

function instagramResponse<T extends z.ZodTypeAny>(entry: T) {
  return z.union([entry, z.object({ data: z.tuple([entry]).rest(z.unknown()) }).transform(({data}) => data[0])]);
}

const instagramToken = instagramResponse(accessToken);
const instagramId = z.union([z.string().min(1), z.number().int().positive().max(Number.MAX_SAFE_INTEGER).transform(String)])
  .optional().catch(undefined);
const instagramAccount = instagramResponse(z.object({
  id: instagramId, user_id: instagramId, username: z.string().min(1),
  followers_count: z.unknown(), media_count: z.unknown(), profile_picture_url: z.unknown(),
}).refine(({id, user_id}) => !!(id || user_id)));

export async function readInstagramContent(snapshot: ConnectedSnapshot, fetcher: typeof fetch, graphBase: string,
  mediaOwner: string, authorization: RequestInit, query: Record<string, string> = {}) {
  try {
    const media = await json<Page<InstagramMedia>>(fetcher, url(graphBase + '/' + encodeURIComponent(mediaOwner) + '/media', {
      fields: 'id,caption,media_type,media_product_type,permalink,timestamp,like_count,comments_count,media_url,thumbnail_url', limit: '12', ...query,
    }), authorization);
    snapshot.items = (media.data ?? []).map((item) => {
      const permalink = instagramPermalink(item.permalink);
      const reel = item.media_product_type === 'REELS' || (permalink && /^\/reels?\//.test(new URL(permalink).pathname));
      const kind = reel ? 'reel'
        : item.media_type === 'VIDEO' ? 'video' : item.media_type === 'CAROUSEL_ALBUM' ? 'carousel' : 'post';
      const caption = item.caption?.trim().slice(0, 2200) || undefined;
      const image = instagramImage(item.media_url);
      return {
        id: item.id, title: caption?.slice(0, 120) || (kind === 'reel' ? 'Reel' : 'Příspěvek'),
        caption, instagramKind: kind, publishedAt: item.timestamp, url: permalink,
        thumbnail: instagramImage(item.thumbnail_url) ?? (item.media_type === 'IMAGE' ||
          (kind === 'carousel' && image && /\.(?:jpe?g|png|webp|avif)$/i.test(new URL(image).pathname)) ? image : undefined),
        metrics: metrics([['Lajky', item.like_count], ['Komentáře', item.comments_count]]),
      };
    });
    const insights = await Promise.allSettled(snapshot.items.slice(0, 5).map(async (item) => {
      const insightsFor = (metric: string) => json<Page<InstagramInsight>>(fetcher,
        url(graphBase + '/' + encodeURIComponent(item.id) + '/insights', { metric, ...query }), authorization);
      const [primary, optional] = await Promise.allSettled([insightsFor('reach,views'), insightsFor('saved,shares')]);
      if (optional.status === 'fulfilled') {
        item.metrics.push(...instagramMediaMetrics(optional.value.data, { saved:'Uložení', shares:'Sdílení' }));
      }
      if (primary.status === 'rejected') throw primary.reason;
      item.metrics.push(...instagramMediaMetrics(primary.value.data, { reach:'Dosah', views:'Zhlédnutí' }));
    }));
    const rejected = insights.find((result) => result.status === 'rejected');
    if (rejected) snapshot.advisory = rejected.reason instanceof ProviderError ? rejected.reason.status : 'ERROR';
  } catch (error) {
    snapshot.advisory = error instanceof ProviderError ? error.status : 'ERROR';
  }
}

export function instagramAdapter(client: Client, version: string, fetcher: typeof fetch): Adapter {
  const graph = 'https://graph.instagram.com/';
  return {
    oauth: {
      redirect: client.redirect,
      authorization: (state) => url('https://www.instagram.com/oauth/authorize', {
        client_id: client.id, redirect_uri: client.redirect, state, response_type: 'code',
        scope: 'instagram_business_basic,instagram_business_manage_insights', enable_fb_login: '0',
      }),
      exchange: async (code) => {
        const short = instagramToken.parse(await json(fetcher, 'https://api.instagram.com/oauth/access_token', {
          method: 'POST',
          body: new URLSearchParams({ client_id: client.id, client_secret: client.secret, code,
            grant_type: 'authorization_code', redirect_uri: client.redirect }),
        }, true));
        return tokenResult(instagramToken.parse(await json(fetcher, url(graph + 'access_token', {
          grant_type: 'ig_exchange_token', client_secret: client.secret, access_token: short.access_token,
        }), {}, true)));
      },
      refresh: async (previous) => tokenResult(instagramToken.parse(await json(fetcher, url(graph + 'refresh_access_token', {
        grant_type: 'ig_refresh_token', access_token: previous.access,
      }), {}, true))),
    },
    async read(access, options) {
      const authorization = bearer(access);
      const parsed = instagramAccount.safeParse(await json(fetcher,
        url(graph + version + '/me', { fields: 'id,user_id,username,followers_count,media_count,profile_picture_url' }), authorization));
      if (!parsed.success) throw new ProviderError('ERROR');
      const account = parsed.data;
      const snapshot: ConnectedSnapshot = {
        // Existing snapshots are keyed by the app-scoped ID when supplied by Meta.
        accountId: (account.id ?? account.user_id)!, accountName: '@' + account.username,
        icon: instagramImage(account.profile_picture_url),
        metrics: metrics([['Sledující', account.followers_count], ['Příspěvky', account.media_count]]),
      };
      if (!options?.metricsOnly) await readInstagramContent(snapshot, fetcher, graph + version, account.user_id ?? 'me', authorization);
      return snapshot;
    },
  };
}

export function discordAdapter(guildId: string, token: string, fetcher: typeof fetch): Adapter {
  return {
    async read() {
      const guild = await json<{id: string; name: string; icon: string | null; approximate_member_count?: number;
        approximate_presence_count?: number}>(fetcher,
        'https://discord.com/api/v10/guilds/' + guildId + '?with_counts=true',
        { headers: { Authorization: 'Bot ' + token } });
      if (guild.id !== guildId || !guild.name) throw new ProviderError('ERROR');
      return {
        accountId: guild.id, accountName: guild.name,
        icon: guild.icon && /^[a-z0-9_]+$/i.test(guild.icon) ? 'https://cdn.discordapp.com/icons/' + guildId + '/' + guild.icon + '.webp' : undefined,
        metrics: metrics([['Členové přibližně', guild.approximate_member_count], ['Online přibližně', guild.approximate_presence_count]]),
      };
    },
  };
}
