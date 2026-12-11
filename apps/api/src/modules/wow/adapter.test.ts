import { expect,test } from 'vitest';
import { createWowAdapter } from './adapter.js';

test('WoW uses official namespaces, excludes untrusted assets and backs off with a cached result', async () => {
  let requests = 0;
  let throttled = false;
  const adapter = createWowAdapter({clientId:'fixture',clientSecret:'fixture-secret',region:'eu',locale:'en_GB',
    character:{realm:'example-realm',name:'test-character'}}, async (input,init) => {
    const url = new URL(String(input));
    const auth = new Headers(init?.headers).get('Authorization');
    if (url.hostname === 'oauth.battle.net') {
      expect(init?.method).toBe('POST');
      return Response.json({access_token:'fixture-token',expires_in:3600});
    }
    requests++;
    expect(auth).toBe('Bearer fixture-token');
    expect(url.hostname).toBe('eu.api.blizzard.com');
    expect(url.searchParams.get('namespace')).toBe(url.pathname.startsWith('/profile') ? 'profile-eu' : 'static-eu');
    expect(url.searchParams.get('locale')).toBe('en_GB');
    if (throttled) return new Response(null,{status:429,headers:{'Retry-After':'60'}});
    if (url.pathname.endsWith('/equipment')) return Response.json({equipped_items:[{name:'QA Sword'}]});
    return Response.json({id:42,name:'QA Object',assets:[{value:'https://render.worldofwarcraft.com/eu/icons/item/qa.jpg'},
      {value:'https://example.invalid/item.png'}]});
  });
  expect(await adapter.game('item',42)).toMatchObject({state:'CONNECTED',cached:false,
    data:{assets:['https://render.worldofwarcraft.com/eu/icons/item/qa.jpg']}});
  expect(await adapter.game('item',42)).toMatchObject({state:'CONNECTED',cached:true});
  expect(await adapter.profile('equipment')).toMatchObject({state:'CONNECTED',data:{equipment:['QA Sword']}});
  throttled = true;
  expect(await adapter.game('item',42,true)).toMatchObject({state:'RATE_LIMITED',cached:true});
  expect(await adapter.game('item',42,true)).toMatchObject({state:'RATE_LIMITED',cached:true});
  expect(requests).toBe(3);
  expect(await createWowAdapter(undefined).game('item',42)).toMatchObject({state:'NOT_CONFIGURED'});
});
