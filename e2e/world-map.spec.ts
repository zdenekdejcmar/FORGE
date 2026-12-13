import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { qaApiUrl } from '../scripts/qa-environment';

test('selects real regions and lights the Citadel gate only after a recorded unlock is equipped', async ({page}, testInfo) => {
  const signup = await page.request.post(qaApiUrl + '/auth/register', {
    data: {email:'atlas-' + randomUUID() + '@forge.test',password:'TestPass123!'},
  });
  expect(signup.status()).toBe(201);
  const session = await signup.json();
  const headers = {Authorization:'Bearer ' + session.token};
  expect((await page.request.post(qaApiUrl + '/character', {headers,data:{name:'Atlas QA'}})).ok()).toBeTruthy();
  const warrior = await page.request.post(qaApiUrl + '/arenas', {headers,data:{name:'Výheň QA',slug:'warrior'}});
  expect(warrior.status()).toBe(201);
  const {id:arenaId} = await warrior.json();
  expect((await page.request.post(qaApiUrl + '/quests', {headers,
    data:{arenaId,title:'Soukromý úkol mapové QA',type:'SIDE',difficulty:'NORMAL',xpReward:50}})).status()).toBe(201);
  await page.addInitScript(({token,user}) => {
    localStorage.setItem('forge-token',token);
    localStorage.setItem('forge-user',JSON.stringify(user));
    localStorage.setItem('forge-guide:dismissed:' + user.id,'1');
  }, session);

  await page.goto('/citadel');
  const citadel = page.getByRole('main');
  const decoration = page.getByRole('region', {name:'Pečeť na bráně'});
  await expect(decoration.getByText('Uzamčená', {exact:true})).toBeVisible();
  await decoration.getByRole('button', {name:'Ukázat náhled pečeti'}).click();
  await expect(citadel).toHaveAttribute('data-sigil','preview');
  await expect(decoration.getByText('Uzamčená', {exact:true})).toBeVisible();
  await page.reload();
  await expect(citadel).not.toHaveAttribute('data-sigil','preview');
  await expect(decoration.getByText('Uzamčená', {exact:true})).toBeVisible();
  const hunt = await page.request.get(qaApiUrl + '/private/hunt', {headers});
  expect(hunt.ok()).toBeTruthy();
  const {day} = await hunt.json();
  const target = {title:'Syntetický střet výhně', condition:'Potvrdit konkrétní krok', difficulty:'NORMAL',
    arenaId, questId:null, creatureId:'golem', source:'forge-original'};
  expect((await page.request.put(qaApiUrl + '/private/hunt/morning',
    {headers,data:{day,revision:0,value:{main:target}}})).ok()).toBeTruthy();
  const start = await page.request.post(qaApiUrl + '/private/encounters',
    {headers,data:{day,slot:'main',revision:1,stages:[{title:'Výheň',conditions:['Dokončit QA krok']}] }});
  expect(start.ok()).toBeTruthy();
  const encounter = qaApiUrl + '/private/encounters/' + (await start.json()).id;
  expect((await page.request.put(encounter + '/step',{headers,data:{stage:0,step:0}})).ok()).toBeTruthy();
  expect((await page.request.post(encounter + '/victory',{headers})).ok()).toBeTruthy();
  await page.reload();
  await expect(decoration.getByText('Vlastněná', {exact:true})).toBeVisible();
  await expect(citadel).not.toHaveAttribute('data-sigil','active');
  expect((await page.request.put(qaApiUrl + '/inventory/emblem',
    {headers,data:{itemId:'boss-victory-sigil'}})).status()).toBe(204);
  await page.reload();
  await expect(decoration.getByText('Aktivní', {exact:true})).toBeVisible();
  await expect(citadel).toHaveAttribute('data-sigil','active');
  await page.screenshot({path:testInfo.outputPath('citadel-owned-decoration.png'), fullPage:true});

  await page.getByRole('link', {name:'Mapa obsidiánové říše'}).click();
  await expect(page.getByRole('heading', {name:'Mapa obsidiánové říše'})).toBeVisible();
  const regions = page.getByRole('group', {name:'Oblasti obsidiánové říše'});
  await expect(regions.getByRole('button')).toHaveCount(6);
  const warriorDetail = page.getByRole('region', {name:'Warrior', exact:true});
  await expect(warriorDetail.getByText('Aktivní questy')).toBeVisible();
  await expect(warriorDetail.getByText('Aktivní questy').locator('..').getByText('1', {exact:true})).toBeVisible();
  await expect(page.getByText('Soukromý úkol mapové QA')).toHaveCount(0);
  await page.screenshot({path:testInfo.outputPath('world-map-desktop.png'), fullPage:true});

  await regions.getByRole('button', {name:'Mystic', exact:true}).press('Enter');
  await expect(page).toHaveURL(/\/map\?realm=mystic$/);
  const mystic = page.getByRole('region', {name:'Mystic', exact:true});
  await expect(mystic.getByText('V této oblasti zatím není přiřazená aréna questů.')).toBeVisible();
  await page.setViewportSize({width:375,height:812});
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.screenshot({path:testInfo.outputPath('world-map-mobile.png'), fullPage:true});
  await page.getByRole('button', {name:'Režim soukromí'}).click();
  await expect(mystic.getByText('Postup a aktivity jsou v režimu soukromí skryté.')).toBeVisible();
  await mystic.getByRole('link', {name:'Vstoupit do arény Mystic'}).click();
  await expect(page).toHaveURL(/\/realms\/mystic$/);
});
