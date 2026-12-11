import { z } from 'zod';
import type { FeaturedHearthstoneCard, HearthstoneFailure } from '../../../../../packages/validation/src/hearthstone.js';

const id = 131851;
const sourceUrl = 'https://hearthstone.blizzard.com/en-us/cards/131851';
const fallbackCard = { id, name: 'Y\'Shaarj, Titan Bane', sourceUrl };
const freshFor = 600_000;
const defaultBackoff = 60_000;

const tokenSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.number().finite().positive(),
});

const cardSchema = z.object({
  id: z.literal(id),
  name: z.string().trim().min(1).max(200),
  manaCost: z.number().int().nonnegative(),
  attack: z.number().int().nonnegative().optional(),
  health: z.number().int().nonnegative().optional(),
  text: z.string().max(8000).optional(),
  artistName: z.string().max(200).optional(),
  image: z.string().optional(),
});

function cardImage(value?: string) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (url.origin === 'https://d15f34w2p8l1cc.cloudfront.net' &&
        !url.username && !url.password && !url.search && !url.hash &&
        /^\/hearthstone\/[a-zA-Z0-9_/-]+\.(?:png|webp|jpe?g)$/.test(url.pathname)) {
      return url.href;
    }
  } catch {
    return undefined;
  }
}

function retryTime(value: string | null, now: number) {
  const header = value?.trim() ?? '';
  if (/^\d+$/.test(header)) {
    const delay = Math.min(Number(header) * 1000, 8.64e15 - now);
    return now + delay;
  }
  const httpDate = /^(?:[A-Z][a-z]+, \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT|[A-Z][a-z]+, \d{2}-[A-Z][a-z]{2}-\d{2} \d{2}:\d{2}:\d{2} GMT|[A-Z][a-z]{2} [A-Z][a-z]{2} [ \d]\d \d{2}:\d{2}:\d{2} \d{4})$/;
  const date = httpDate.test(header) ? Date.parse(header) : NaN;
  return Number.isFinite(date) && date > now ? date : now + defaultBackoff;
}

type Rejection = { ok: false; failure: HearthstoneFailure; retryAt: number };
type LiveCard = Extract<FeaturedHearthstoneCard, { status: 'fresh' | 'cached' }>;

async function request<T>(
  fetcher: typeof fetch,
  stage: 'oauth' | 'card',
  url: string,
  schema: z.ZodType<T>,
  init: RequestInit,
): Promise<{ ok: true; data: T } | Rejection> {
  const signal = AbortSignal.timeout(2500);
  const failure = (reason: HearthstoneFailure['reason']): Rejection => ({
    ok: false, failure: { stage, reason }, retryAt: Date.now() + defaultBackoff,
  });

  try {
    const response = await fetcher(url, { ...init, signal, redirect: 'error' });
    if (!response.ok) {
      return {
        ok: false,
        failure: { stage, reason: response.status === 429 ? 'rate_limited' : 'upstream_rejected', httpStatus: response.status },
        retryAt: retryTime(response.headers.get('Retry-After'), Date.now()),
      };
    }

    try {
      return { ok: true, data: schema.parse(await response.json()) };
    } catch (error) {
      if (signal.aborted || (error instanceof Error && error.name === 'TimeoutError')) return failure('timeout');
      return failure(error instanceof SyntaxError || error instanceof z.ZodError ? 'invalid_payload' : 'network_error');
    }
  } catch (error) {
    return failure(signal.aborted || (error instanceof Error && error.name === 'TimeoutError') ? 'timeout' : 'network_error');
  }
}

export function requestBattlenetToken(clientId: string, clientSecret: string, fetcher: typeof fetch) {
  const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  return request(fetcher, 'oauth', 'https://oauth.battle.net/token', tokenSchema, {
    method:'POST',
    headers:{ Authorization:`Basic ${credentials}`, 'Content-Type':'application/x-www-form-urlencoded' },
    body:'grant_type=client_credentials',
  });
}

export function createHearthstoneAdapter(
  clientId?: string,
  clientSecret?: string,
  fetcher: typeof fetch = fetch,
  onFailure: (failure: HearthstoneFailure) => void = () => {},
) {
  let token: { value: string; validUntil: number } | undefined;
  let live: { card: LiveCard; fetchedAt: number } | undefined;
  let backoff: Rejection | undefined;
  let pending: Promise<FeaturedHearthstoneCard> | undefined;
  const missing: HearthstoneFailure = { stage: 'configuration', reason: 'missing_configuration' };
  let configurationReported = false;

  function useBackoff(rejection: Rejection): FeaturedHearthstoneCard {
    const diagnostic = rejection.failure;
    const retryAt = new Date(rejection.retryAt).toISOString();
    if (live) return { ...live.card, status: 'stale', diagnostic, retryAt };
    return { ...fallbackCard, source: 'fallback', status: 'fallback', diagnostic, retryAt };
  }

  function recordFailure(rejection: Rejection) {
    backoff = rejection;
    onFailure(rejection.failure);
    return useBackoff(rejection);
  }

  async function loadCard(): Promise<FeaturedHearthstoneCard> {
    if (!clientId || !clientSecret) {
      if (!configurationReported) onFailure(missing);
      configurationReported = true;
      return { ...fallbackCard, source: 'fallback', status: 'fallback', diagnostic: missing };
    }

    if (!token || token.validUntil <= Date.now()) {
      const result = await requestBattlenetToken(clientId, clientSecret, fetcher);
      if (!result.ok) return recordFailure(result);
      token = {
        value: result.data.access_token,
        validUntil: Date.now() + Math.max(0, result.data.expires_in - 30) * 1000,
      };
    }

    const result = await request(fetcher, 'card', 'https://eu.api.blizzard.com/hearthstone/cards/131851?locale=en_US', cardSchema, {
      headers: { Authorization: `Bearer ${token.value}` },
    });
    if (!result.ok) {
      if (result.failure.httpStatus === 401) token = undefined;
      return recordFailure(result);
    }

    const { name, manaCost, attack, health, image, text, artistName } = result.data;
    const fetchedAt = Date.now();
    const card: LiveCard = {
      id, sourceUrl, name, manaCost, attack, health,
      imageUrl: cardImage(image),
      rules: text?.replace(/<\/?[a-z][^>]*>/gi, ' ').replace(/\s+/g, ' ').trim(),
      artist: artistName,
      source: 'blizzard', status: 'fresh', fetchedAt: new Date(fetchedAt).toISOString(),
    };
    live = { card, fetchedAt };
    backoff = undefined;
    return card;
  }

  return function getFeaturedCard(force = false): Promise<FeaturedHearthstoneCard> {
    const now = Date.now();
    if (backoff && now < backoff.retryAt) return Promise.resolve(useBackoff(backoff));
    if (!force && live && now - live.fetchedAt < freshFor) return Promise.resolve({ ...live.card, status: 'cached' });
    pending ??= loadCard().finally(() => { pending = undefined; });
    return pending;
  };
}
