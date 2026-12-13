import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import type { ConnectionView } from '../packages/domain/src/connected-realms';
import { qaApiUrl } from '../scripts/qa-environment';

test('Rockstar distinguishes an updated live preview from the persisted Instagram snapshot', async ({page}, testInfo) => {
  const signup = await page.request.post(qaApiUrl + '/auth/register', {
    data: { email:'rockstar-' + randomUUID() + '@forge.test', password:'TestPass123!' },
  });
  expect(signup.status()).toBe(201);
  const session = await signup.json();
  const headers = {Authorization:'Bearer ' + session.token};
  expect((await page.request.post(qaApiUrl + '/character', {headers, data:{name:'Rockstar QA'}})).ok()).toBeTruthy();
  await page.addInitScript(({token,user}) => {
    localStorage.setItem('forge-token', token);
    localStorage.setItem('forge-user', JSON.stringify(user));
    localStorage.setItem('forge-guide:dismissed:' + user.id, '1');
  }, session);

  const lastSync = new Date(Date.now() - 2 * 86400000).toISOString();
  const icon = 'https://scontent.fixture.cdninstagram.com/profile.jpg';
  const thumbnail = 'https://scontent.fixture.cdninstagram.com/post.jpg';
  const instagram: ConnectionView = {provider:'instagram', status:'CONNECTED', authorization:'server-token',
    accountName:'@rockstar_fixture', accountId:'fixture-account', lastSync,
    snapshots:[{day:lastSync.slice(0, 10), data:{ accountId:'fixture-account', accountName:'@rockstar_fixture', icon,
      metrics:[{name:'Sledující',value:42}],
      items:[{id:'sample-reel', title:'Ukázka', instagramKind:'reel', caption:'Ukázka s celým popiskem.',
        url:'https://www.instagram.com/reel/Fixture/', thumbnail, metrics:[{name:'Uložení', value:0}]}],
    }}]};

  await page.route('https://scontent.fixture.cdninstagram.com/**', (route) => route.fulfill({
    contentType:'image/svg+xml', body:'<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="#604080"/></svg>',
  }));
  await page.route(qaApiUrl + '/connected-realms', (route) => route.fulfill({json:[instagram]}));
  await page.route(qaApiUrl + '/connected-realms/instagram/live', (route) => route.fulfill({
    json:{accountId:'fixture-account', checkedAt:new Date().toISOString(), metrics:[{name:'Sledující',value:43}]},
  }));

  await page.goto('/realms/rockstar');
  const tile = page.getByRole('article').filter({has:page.getByRole('heading', {name:'Instagram', exact:true})});
  await expect(tile.getByRole('heading', {name:'Poslední uložený snímek'})).toBeVisible();
  await expect(tile.getByText('Uložená data jsou starší než 24 hodin.')).toBeVisible();
  await expect(tile.locator('.obs-provider-icon')).toHaveAttribute('src', icon);
  await tile.getByRole('button', {name:'Načíst živé údaje'}).click();
  await expect(tile.getByRole('region', {name:'Živé údaje'}).getByText('43', {exact:true})).toBeVisible();
  await expect(tile.getByText('42', {exact:true})).toBeVisible();

  await tile.getByText('Výkon obsahu při poslední synchronizaci').click();
  await expect(tile.locator('.rockstar-thumbnail')).toHaveAttribute('src', thumbnail);
  await expect(tile.getByText('Reel', {exact:true})).toBeVisible();
  await expect(tile.getByText('0', {exact:true})).toBeVisible();
  await expect(tile.getByText(/Nedostupné v tomto snímku.*Sdílení/)).toBeVisible();
  await tile.getByText('Celý popisek').click();
  await expect(tile.getByText('Ukázka s celým popiskem.')).toBeVisible();
  await page.screenshot({path:testInfo.outputPath('rockstar-desktop.png'), fullPage:true});
  await page.setViewportSize({width:375,height:812});
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.screenshot({path:testInfo.outputPath('rockstar-mobile.png'), fullPage:true});
  await page.getByRole('button', {name:'Režim soukromí'}).click();
  await expect(tile).toHaveCount(0);
});
