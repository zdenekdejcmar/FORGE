import { randomUUID } from 'node:crypto';
import { expect,test } from '@playwright/test';
import { qaApiUrl } from '../scripts/qa-environment';

test('equips a visible portrait frame and preserves the real title across screens',async ({page}) => {
  const signup = await page.request.post(qaApiUrl + '/auth/register',{
    data:{email:'portrait-' + randomUUID() + '@forge.test',password:'TestPass123!'},
  });
  expect(signup.status()).toBe(201);
  const session = await signup.json();
  const headers = {Authorization:'Bearer ' + session.token};
  expect((await page.request.post(qaApiUrl + '/character',{headers,data:{name:'Portrait QA'}})).ok()).toBeTruthy();
  const arena = await page.request.post(qaApiUrl + '/arenas',{headers,data:{name:'Portrait QA arena',slug:'portrait-qa'}});
  expect(arena.ok()).toBeTruthy();
  const quest = await page.request.post(qaApiUrl + '/quests',{headers,data:{arenaId:(await arena.json()).id,
    title:'Portrait unlock',type:'MAIN',difficulty:'HARD',xpReward:1300}});
  const completion = await page.request.post(qaApiUrl + '/quests/' + (await quest.json()).id + '/complete',{headers});
  expect(completion.ok()).toBeTruthy();
  expect((await completion.json()).characterProgress.level).toBeGreaterThanOrEqual(3);
  for (const grams of [75000,80000]) {
    expect((await page.request.post(qaApiUrl+'/warrior/performances',{headers,
      data:{id:randomUUID(),lift:'bench',grams,performedOn:'2025-01-02'}})).ok()).toBeTruthy();
  }
  await page.addInitScript(({token,user}) => {
    localStorage.setItem('forge-token',token);
    localStorage.setItem('forge-user',JSON.stringify(user));
  },session);
  await page.goto('/inventory');
  const figure = page.getByRole('figure',{name:'Podoba postavy Portrait QA'});
  const art = figure.locator('.living-character-art');
  await page.getByRole('button',{name:'Nasadit Kovaný štít'}).click();
  await expect(figure.getByRole('img',{name:'Nasazený Kovaný štít · hrudní plát'})).toBeVisible();
  await page.getByRole('button',{name:'Sundat Kovaný štít'}).click();
  await expect(figure.locator('.cinematic-armor')).toHaveCount(0);
  await expect(art).toHaveCSS('box-shadow','none');
  await page.getByRole('button',{name:'Nasadit Antické zlato'}).click();
  await expect(figure).toHaveAttribute('data-frame','antique-gold');
  await expect(art).not.toHaveCSS('box-shadow','none');
  await page.getByRole('button',{name:'Nasadit Strážce výhně'}).click();
  await expect(figure.locator('.living-character-title')).toHaveText('Strážce výhně');
  const necklace = figure.getByRole('img',{name:'Nasazený náhrdelník Strážce výhně',exact:true});
  await expect(necklace).toBeVisible();
  await page.getByRole('button',{name:'Sundat Strážce výhně'}).click();
  await expect(necklace).toHaveCount(0);
  await page.getByRole('button',{name:'Nasadit Strážce výhně'}).click();
  await page.getByRole('navigation',{name:'Hlavní navigace'}).getByRole('link',{name:'Domů',exact:true}).click();
  await expect(figure).toHaveAttribute('data-frame','antique-gold');
  await expect(figure.locator('.living-character-title')).toHaveText('Strážce výhně');
  await expect(necklace).toBeVisible();
  await page.getByRole('navigation',{name:'Hlavní navigace'}).getByRole('link',{name:'Výbava',exact:true}).click();
  await page.getByRole('button',{name:'Sundat Antické zlato'}).click();
  await expect(art).toHaveCSS('box-shadow','none');
  await page.route('**/art/living-world/asiru-portrait.jpg',route=>route.abort());
  await page.reload();
  await expect(figure.getByText('Portrét je nedostupný')).toBeVisible();
});
