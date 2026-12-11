import { randomUUID } from 'node:crypto';
import { expect,test } from '@playwright/test';
import { qaApiUrl } from '../scripts/qa-environment';

test('real quest completion schedules an audible fanfare even behind a recent quest acceptance', async ({page}) => {
  const signup = await page.request.post(qaApiUrl + '/auth/register', {
    data:{email:'fanfare-' + randomUUID() + '@forge.test',password:'TestPass123!'},
  });
  expect(signup.status()).toBe(201);
  const session = await signup.json();
  const headers = {Authorization:'Bearer ' + session.token};
  expect((await page.request.post(qaApiUrl + '/character',{headers,data:{name:'Fanfare QA'}})).ok()).toBeTruthy();
  expect((await page.request.post(qaApiUrl + '/arenas',{headers,data:{name:'Music test',slug:'music-test'}})).ok()).toBeTruthy();
  await page.addInitScript(({token,user}) => {
    localStorage.setItem('forge-token',token);
    localStorage.setItem('forge-user',JSON.stringify(user));
    const calls: {frequency:number;state:string}[] = [];
    Object.defineProperty(window,'forgeFanfare',{value:calls});
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when) {
      calls.push({ frequency:this.frequency.value, state:this.context.state });
      start.call(this,when);
    };
  },session);
  await page.goto('/quests');
  await page.getByRole('button',{name:'Zapnout zvuk'}).click();
  await page.getByRole('button',{name:'Nový quest'}).click();
  await page.getByLabel('Název',{exact:true}).fill('Přijmout a dokončit');
  await page.waitForTimeout(140);
  await page.getByRole('button',{name:'Uložit quest'}).click();
  await page.getByRole('button',{name:'Dokončit quest',exact:true}).click();
  await expect(page.getByRole('complementary',{name:'Herní odměna'}).getByText('+50 XP')).toBeVisible();
  await expect.poll(() => page.evaluate(() => {
    const calls = (window as unknown as {forgeFanfare:{frequency:number;state:string}[]}).forgeFanfare;
    return calls.some(({frequency,state}) => Math.abs(frequency - 329.63) < .02 && state === 'running');
  }),{timeout:2000}).toBe(true);
});
