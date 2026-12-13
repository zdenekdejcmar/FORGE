import { expect, test } from 'vitest';
import { instagramAdapter, youtubeAdapter } from './providers.js';

const instagramClient = { id:'fixture-app', secret:'fixture-secret',
  redirect:'https://forge.example/connected-realms/instagram/callback' };

test.each([
  { wrapped: false, profile: { id: 'ig-id' }, accountId: 'ig-id', mediaOwner: 'me' },
  { wrapped: true, profile: { user_id: '17841400000000001' }, accountId: '17841400000000001', mediaOwner: '17841400000000001' },
  { wrapped: false, profile: { id: 'ig-id', user_id: '17841400000000001' }, accountId: 'ig-id', mediaOwner: '17841400000000001' },
])('Instagram reads $profile and handles wrapped responses ($wrapped)', async ({ wrapped, profile, accountId, mediaOwner }) => {
  const observed: string[] = [];
  const respond = (entry: object) => Response.json(wrapped ? { data: [entry] } : entry);
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    observed.push(url.origin + url.pathname);
    if (url.hostname === 'api.instagram.com') {
      expect(init?.method).toBe('POST');
      expect((init?.body as URLSearchParams).get('code')).toBe('fixture-code');
      return respond({ access_token: 'fixture-short' });
    }
    if (url.pathname === '/access_token') {
      expect(url.searchParams.get('access_token')).toBe('fixture-short');
      return respond({ access_token: 'fixture-long', expires_in: 3600 });
    }
    if (url.pathname === '/refresh_access_token') {
      expect(url.searchParams.get('access_token')).toBe('fixture-long');
      return respond({ access_token: 'fixture-refreshed', expires_in: 86000 });
    }
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer fixture-refreshed');
    if (url.pathname === '/v27.0/me') {
      expect(url.searchParams.get('fields')?.split(',')).toEqual(expect.arrayContaining(['id', 'user_id']));
      return respond({ ...profile, username: 'test_ig', followers_count: 21 });
    }
    if (url.pathname === '/v27.0/' + mediaOwner + '/media') {
      return Response.json({ data: [{ id:'media-id', media_type:'VIDEO', media_product_type:'REELS', like_count: 5 }] });
    }
    expect(url.pathname).toBe('/v27.0/media-id/insights');
    if (url.searchParams.get('metric') === 'saved,shares') return Response.json({ data: [] });
    return Response.json({ data: [{ name:'reach',values:[{value:12}] }] });
  };
  const adapter = instagramAdapter(instagramClient, 'v27.0', fetcher);
  const authorize = new URL(adapter.oauth!.authorization('fixture-state', 'unused'));
  expect(authorize.origin).toBe('https://www.instagram.com');
  expect(authorize.searchParams.get('scope')).toBe('instagram_business_basic,instagram_business_manage_insights');
  const original = await adapter.oauth!.exchange('fixture-code','');
  expect(original.access).toBe('fixture-long');
  const refreshed = await adapter.oauth!.refresh(original);
  expect(await adapter.read(refreshed.access)).toMatchObject({
    accountId, accountName:'@test_ig', metrics:[{name:'Sledující',value:21}],
    items:[{title:'Reel',metrics:[{name:'Lajky',value:5},{name:'Dosah', value:12}]}],
  });
  expect(observed).toHaveLength(7);
});

test('Instagram loads CDN images and reports only returned insights for each media item', async () => {
  const picture = 'https://scontent.example.cdninstagram.com/profile.jpg?oh=fixture-image-signature';
  const reelCover = 'https://scontent.example.fbcdn.net/reel.jpg?oe=1234';
  const fetcher: typeof fetch = async (target) => {
    const request = new URL(String(target));
    if (request.pathname === '/v27.0/me') {
      expect(request.searchParams.get('fields')).toContain('profile_picture_url');
      return Response.json({ id:'fixture', user_id:'123', username:'test_ig', profile_picture_url:picture });
    }
    if (request.pathname === '/v27.0/123/media') {
      expect(request.searchParams.get('fields')?.split(',')).toEqual(expect.arrayContaining(['thumbnail_url','media_url']));
      return Response.json({ data:[
        { id:'reel', caption:'Fixture reel', media_type:'VIDEO', thumbnail_url:reelCover,
          media_url:'https://scontent.example.fbcdn.net/reel.mp4', permalink:'https://www.instagram.com/reel/ABC123/?igsh=share-key' },
        { id:'image', media_type:'IMAGE', media_url:'https://scontent.example.cdninstagram.com/photo.jpg?access_token=never-save',
          permalink:'https://www.instagram.com@untrusted.invalid/p/ABC123/' },
        { id:'album', media_type:'CAROUSEL_ALBUM', media_url:'https://scontent.example.fbcdn.net/photo.jpg' },
        { id:'foreign', media_type:'IMAGE', media_url:'https://scontent.example.cdninstagram.com.untrusted.invalid/photo.jpg' },
        { id:'http', media_type:'IMAGE', media_url:'http://scontent.example.cdninstagram.com/photo.jpg' },
      ] });
    }
    if (request.searchParams.get('metric') === 'saved,shares') {
      return request.pathname.endsWith('/reel/insights') ? Response.json({data:[
        {name:'saved',values:[{value:0}]},{name:'shares',total_value:{value:8}},{name:'unsupported',values:[{value:10}]},
      ]}) : Response.json({error:{code:100}}, {status:400});
    }
    return Response.json({data:[{name:'reach',values:[{value:12}]}]});
  };
  const snapshot = await instagramAdapter(instagramClient, 'v27.0', fetcher).read('fixture-token');
  expect(snapshot.icon).toBe(picture);
  expect(snapshot.advisory).toBeUndefined();
  expect(snapshot.items).toMatchObject([
    { instagramKind:'reel', thumbnail:reelCover, url:'https://www.instagram.com/reel/ABC123/', caption:'Fixture reel',
      metrics:[{name:'Uložení',value:0},{name:'Sdílení',value:8},{name:'Dosah',value:12}] },
    { instagramKind:'post', metrics:[{name:'Dosah',value:12}] },
    { instagramKind:'carousel', thumbnail:'https://scontent.example.fbcdn.net/photo.jpg' },
    { instagramKind:'post' },
    { instagramKind:'post' },
  ]);
  expect(snapshot.items?.[1]?.thumbnail).toBeUndefined();
  expect(snapshot.items?.[1]?.url).toBeUndefined();
  expect(snapshot.items?.[3]?.thumbnail).toBeUndefined();
  expect(snapshot.items?.[4]?.thumbnail).toBeUndefined();
});

test('Instagram rejects an empty token envelope and an unsafe numeric account ID', async () => {
  const empty = instagramAdapter(instagramClient, 'v27.0', async () => Response.json({ data: [] }));
  await expect(empty.oauth!.exchange('fixture-code', '')).rejects.toThrow();
  const unsafe = instagramAdapter(instagramClient, 'v27.0', async () =>
    Response.json({ user_id: Number.MAX_SAFE_INTEGER + 2, username: 'fixture' }));
  await expect(unsafe.read('fixture-token')).rejects.toMatchObject({ status: 'ERROR' });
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
