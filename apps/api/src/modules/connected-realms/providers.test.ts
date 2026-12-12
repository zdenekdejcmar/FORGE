import { expect, test } from 'vitest';
import { instagramAdapter, youtubeAdapter } from './providers.js';

test('Instagram exchanges and refreshes credentials and reads only available profile and content metrics', async () => {
  const observed: string[] = [];
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    observed.push(url.origin + url.pathname);
    if (url.hostname === 'api.instagram.com') {
      expect(init?.method).toBe('POST');
      expect((init?.body as URLSearchParams).get('code')).toBe('fixture-code');
      return Response.json({ access_token: 'fixture-short' });
    }
    if (url.pathname === '/access_token') {
      expect(url.searchParams.get('access_token')).toBe('fixture-short');
      return Response.json({ access_token: 'fixture-long', expires_in: 3600 });
    }
    if (url.pathname === '/refresh_access_token') {
      expect(url.searchParams.get('access_token')).toBe('fixture-long');
      return Response.json({ access_token: 'fixture-refreshed', expires_in: 86000 });
    }
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer fixture-refreshed');
    if (url.pathname === '/v25.0/me') {
      return Response.json({ id: 'ig-id', username: 'test_ig', followers_count: 21 });
    }
    if (url.pathname === '/v25.0/me/media') {
      return Response.json({ data: [{ id:'media-id', media_type:'VIDEO', media_product_type:'REELS', like_count: 5 }] });
    }
    expect(url.pathname).toBe('/v25.0/media-id/insights');
    return Response.json({ data: [{ name:'reach',values:[{value:12}] }] });
  };
  const adapter = instagramAdapter({ id:'fixture-app',secret:'fixture-secret',
    redirect:'https://forge.example/connected-realms/instagram/callback' }, 'v25.0', fetcher);
  const authorize = new URL(adapter.oauth!.authorization('fixture-state', 'unused'));
  expect(authorize.origin).toBe('https://www.instagram.com');
  expect(authorize.searchParams.get('scope')).toBe('instagram_business_basic,instagram_business_manage_insights');
  const original = await adapter.oauth!.exchange('fixture-code','');
  const refreshed = await adapter.oauth!.refresh(original);
  expect(await adapter.read(refreshed.access)).toMatchObject({
    accountName:'@test_ig', metrics:[{name:'Sledující',value:21}],
    items:[{title:'Reel',metrics:[{name:'Lajky',value:5},{name:'Dosah', value:12}]}],
  });
  expect(observed).toHaveLength(6);
});

test('YouTube reports genuine retention points independently of video counts', async () => {
  const reportWindows: { start: string; end: string }[] = [];
  const fetcher: typeof fetch = async (input) => {
    const url = new URL(String(input));
    if (url.hostname === 'youtubeanalytics.googleapis.com') {
      if (url.searchParams.get('dimensions') === 'elapsedVideoTimeRatio') {
        expect(url.searchParams.get('filters')).toBe('video==clip');
        return Response.json({ rows: [[0.01, 1.4], [0.25, 1.1], [0.5, 0.62], [1, 0.3]] });
      }
      reportWindows.push({start:url.searchParams.get('startDate')!,end:url.searchParams.get('endDate')!});
      return Response.json({ rows: [[90, 75, 40, 55, 6, 2]] });
    }
    if (url.pathname.endsWith('/channels')) return Response.json({ items: [{
      id:'channel', snippet:{ title:'Test channel',thumbnails:{default:{url:'https://yt3.ggpht.com/channel'}} }, statistics:{ hiddenSubscriberCount:true, subscriberCount:'2' },
      contentDetails: { relatedPlaylists:{ uploads:'uploads' } },
    }] });
    if (url.pathname.endsWith('/playlistItems')) return Response.json({ items:[{contentDetails:{videoId:'clip'}}] });
    return Response.json({ items:[{id:'clip',snippet:{title:'Test clip',thumbnails:{default:{url:'https://untrusted.invalid/clip'}}},statistics:{viewCount:'333', likeCount:'0'}}] });
  };
  const adapter = youtubeAdapter({ id:'fixture-app',secret:'fixture-secret',
    redirect:'http://localhost:3001/connected-realms/youtube/callback' }, fetcher);
  const result=await adapter.read('fixture-token');
  expect(result).toMatchObject({
    icon:'https://yt3.ggpht.com/channel',metrics: [], report:{metrics:[{value:90},{value:75},{value:40},{value:55},{value:6},{value:2}]},
    items:[{ title:'Test clip', metrics:[{value:333},{value:0}],
      retention:{segments:[{position:0.25,watchRatio:1.1},{position:0.5,watchRatio:0.62},{position:1,watchRatio:0.3}]} }],
  });
  expect(result.items?.[0].thumbnail).toBeUndefined();
  expect(reportWindows).toHaveLength(6);
  for (const days of [7,30,90] as const) {
    const {current,previous}=result.periods![days]!;
    expect(Date.parse(current!.to)-Date.parse(current!.from)).toBe((days-1)*86400000);
    expect(Date.parse(previous!.to)-Date.parse(previous!.from)).toBe((days-1)*86400000);
    expect(Date.parse(current!.from)-Date.parse(previous!.to)).toBe(86400000);
  }
});
