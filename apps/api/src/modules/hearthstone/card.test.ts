import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHearthstoneAdapter } from './card';

const start = new Date('2026-04-04T10:00:00Z');
const token = () => Response.json({ access_token: 'fixture-token', expires_in: 7200 });
const image = 'https://d15f34w2p8l1cc.cloudfront.net/hearthstone/fixture.png';
const card = (manaCost = 8, imageUrl = image) => Response.json({
  id: 131851, name: 'Fixture card', manaCost, image: imageUrl, text: '<b>Fixture ability</b>', attack: 4, extra: 'private value',
});

afterEach(() => vi.useRealTimers());

describe('Hearthstone adapter', () => {
  it('shares in-flight reads, serves fresh cache and exposes only public metadata', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(token()).mockResolvedValueOnce(card());
    const getCard = createHearthstoneAdapter('fixture-id', 'fixture-secret', fetcher);
    const [first, second] = await Promise.all([getCard(), getCard()]);
    expect(first).toMatchObject({ id: 131851, source: 'blizzard', status: 'fresh', imageUrl: image, rules: 'Fixture ability', manaCost: 8 });
    expect(second).toEqual(first);
    expect(await getCard()).toMatchObject({ status: 'cached', fetchedAt: expect.any(String) });
    expect(JSON.stringify(first)).not.toMatch(/fixture-token|fixture-secret|private value/);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher).toHaveBeenNthCalledWith(1, 'https://oauth.battle.net/token',
      expect.objectContaining({ method: 'POST', body: 'grant_type=client_credentials', redirect: 'error' }));
    expect(fetcher).toHaveBeenNthCalledWith(2, 'https://eu.api.blizzard.com/hearthstone/cards/131851?locale=en_US',
      expect.objectContaining({ headers: { Authorization: 'Bearer fixture-token' }, redirect: 'error' }));
  });

  it.each([
    ['upstream_rejected', () => Promise.resolve(new Response('sensitive rejected body', { status: 503 }))],
    ['timeout', () => Promise.reject(new DOMException('sensitive timeout body', 'TimeoutError'))],
    ['invalid_payload', () => Promise.resolve(Response.json({ id: 42 }))],
  ])('retains the last good card after %s and recovers after cooldown', async (reason, failure) => {
    vi.useFakeTimers().setSystemTime(start);
    const log = vi.fn();
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(token()).mockResolvedValueOnce(card())
      .mockImplementationOnce(failure).mockResolvedValueOnce(card(9));
    const getCard = createHearthstoneAdapter('fixture-id', 'fixture-secret', fetcher, log);
    await getCard();
    vi.setSystemTime(start.getTime() + 600_001);
    const stale = await getCard();
    expect(stale).toMatchObject({ source: 'blizzard', status: 'stale', manaCost: 8, fetchedAt: start.toISOString(), diagnostic: { stage: 'card', reason } });
    expect(await getCard()).toEqual(stale);
    expect(log).toHaveBeenCalledTimes(1);
    expect(JSON.stringify([stale, log.mock.calls])).not.toMatch(/sensitive|fixture-secret|fixture-token/);
    vi.setSystemTime(start.getTime() + 660_001);
    expect(await getCard()).toMatchObject({ status: 'fresh', manaCost: 9 });
    expect(fetcher).toHaveBeenCalledTimes(4);
  });

  it.each([
    { stage: 'oauth', header: '3600' },
    { stage: 'card', header: new Date(start.getTime() + 3_600_000).toUTCString() },
  ])('respects Retry-After $header at $stage', async ({ stage, header }) => {
    vi.useFakeTimers().setSystemTime(start);
    const fetcher = vi.fn<typeof fetch>();
    if (stage === 'card') fetcher.mockResolvedValueOnce(token());
    fetcher.mockResolvedValueOnce(new Response(null, { status: 429, headers: { 'Retry-After': header } }));
    if (stage === 'oauth') fetcher.mockResolvedValueOnce(token());
    fetcher.mockResolvedValueOnce(card());
    const getCard = createHearthstoneAdapter('fixture-id', 'fixture-secret', fetcher);
    expect(await getCard()).toMatchObject({ status: 'fallback', diagnostic: { stage, reason: 'rate_limited', httpStatus: 429 } });
    const calls = fetcher.mock.calls.length;
    vi.setSystemTime(start.getTime() + 3_599_999);
    await getCard();
    expect(fetcher).toHaveBeenCalledTimes(calls);
    vi.setSystemTime(start.getTime() + 3_600_000);
    expect(await getCard()).toMatchObject({ status: 'fresh', manaCost: 8 });
  });

  it('skips upstream calls and identifies missing configuration', async () => {
    const fetcher = vi.fn<typeof fetch>();
    const log = vi.fn();
    const getCard = createHearthstoneAdapter('fixture-id', undefined, fetcher, log);
    expect(await getCard()).toMatchObject({ source: 'fallback', diagnostic: { stage: 'configuration', reason: 'missing_configuration' } });
    await getCard();
    expect(fetcher).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledTimes(1);
  });

  it('clears a rejected token and validates image origins', async () => {
    vi.useFakeTimers().setSystemTime(start);
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(token()).mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(token()).mockResolvedValueOnce(card(8, 'https://example.test/fixture.png'));
    const getCard = createHearthstoneAdapter('fixture-id', 'fixture-secret', fetcher);
    expect(await getCard()).toMatchObject({ diagnostic: { stage: 'card', reason: 'upstream_rejected', httpStatus: 401 } });
    vi.setSystemTime(start.getTime() + 60_000);
    expect((await getCard()).imageUrl).toBeUndefined();
    expect(fetcher.mock.calls.filter(([url]) => url === 'https://oauth.battle.net/token')).toHaveLength(2);
  });

  it('reports an OAuth network error separately from a rejected response', async () => {
    const fetcher = vi.fn<typeof fetch>().mockRejectedValue(new Error('private fixture detail'));
    const result = await createHearthstoneAdapter('fixture-id', 'fixture-secret', fetcher)();
    expect(result).toMatchObject({ status: 'fallback', diagnostic: { stage: 'oauth', reason: 'network_error' } });
    expect(JSON.stringify(result)).not.toContain('private fixture detail');
  });
});
