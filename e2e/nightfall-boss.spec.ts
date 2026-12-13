import { randomUUID } from 'node:crypto';
import { expect,test } from '@playwright/test';
import { qaApiUrl } from '../scripts/qa-environment';

test('historical Hunt, boss stages, reward and Trophy Room remain connected after reload', async ({page},testInfo) => {
  const signup = await page.request.post(qaApiUrl + '/auth/register', {
    data:{email:'nightfall-boss-' + randomUUID() + '@forge.test',password:'TestPass123!'},
  });
  expect(signup.status()).toBe(201);
  const session = await signup.json();
  const headers = {authorization:'Bearer ' + session.token};
  expect((await page.request.post(qaApiUrl + '/character',{headers,data:{name:'Nightfall QA'}})).ok()).toBeTruthy();
  const {day} = await (await page.request.get(qaApiUrl + '/private/hunt',{headers})).json();
  const prior = new Date(Date.parse(day + 'T00:00:00Z') - 86_400_000).toISOString().slice(0,10);
  const target = {title:'Nightfall QA plán',condition:'První doložený výsledek',difficulty:'NORMAL',
    arenaId:null,questId:null,creatureId:'golem',source:'forge-original'};
  for (const date of [prior,day]) {
    expect((await page.request.put(qaApiUrl + '/private/hunt/morning',{
      headers,data:{day:date,revision:0,value:{main:target}},
    })).ok()).toBeTruthy();
  }
  await page.addInitScript(({token,user}) => {
    localStorage.setItem('forge-token',token);
    localStorage.setItem('forge-user',JSON.stringify(user));
    localStorage.setItem('forge-guide:dismissed:' + user.id,'1');
  },session);
  await page.goto('/');
  await expect(page.getByRole('region',{name:'Dnešní ranní plán'}).getByText(target.title)).toBeVisible();
  await page.getByRole('button',{name:'Režim soukromí'}).click();
  await expect(page.getByRole('region',{name:'Dnešní ranní plán'})).toHaveCount(0);
  await page.getByRole('button',{name:'Režim soukromí'}).click();
  await page.goto('/hunt');
  await page.getByLabel('Datum plánu').fill(prior);
  await expect(page).toHaveURL(new RegExp('day=' + prior));
  await expect(page.getByText('Poslední potvrzení')).toBeVisible();
  await page.getByRole('link',{name:'Střety',exact:true}).click();
  await page.getByRole('button',{name:'Přidat fázi'}).click();
  const phase = page.getByRole('group',{name:'Fáze 2',exact:true});
  await phase.getByLabel('Název fáze').fill('Finalizace');
  await phase.getByLabel('Podmínka 1').fill('Druhý doložený výsledek');
  await page.getByRole('button',{name:'Zahájit střet'}).click();
  await page.getByRole('button',{name:'Potvrdit splnění: První doložený výsledek'}).click();
  await expect(page.getByText('Odolnost 50 %')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Odolnost 50 %')).toBeVisible();
  await page.screenshot({path:testInfo.outputPath('boss-stages.png'),fullPage:true});
  await page.getByRole('button',{name:'Potvrdit splnění: Druhý doložený výsledek'}).click();
  await page.getByRole('button',{name:'Potvrdit vítězství'}).click();
  await expect(page.getByRole('status').filter({hasText:'Vítězství · +10 XP'})).toBeVisible();
  await page.screenshot({path:testInfo.outputPath('boss-victory.png'),fullPage:true});
  await page.goto('/trophies');
  await expect(page.getByRole('region',{name:'Poražení bossové'}).getByRole('link',{name:target.title})).toBeVisible();
  await expect(page.getByRole('link',{name:'Pečeť poraženého bosse'})).toBeVisible();
  await page.screenshot({path:testInfo.outputPath('trophy-room.png'),fullPage:true});
  expect((await (await page.request.get(qaApiUrl + '/progress/character',{headers})).json()).totalXp).toBe(10);
});
