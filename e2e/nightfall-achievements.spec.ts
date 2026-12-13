import { randomUUID } from 'node:crypto';
import { expect,test } from '@playwright/test';
import { qaApiUrl } from '../scripts/qa-environment';

test('creates a personal achievement, confirms it, and shows the real award in the Trophy Room', async ({page},testInfo) => {
  const signup = await page.request.post(qaApiUrl + '/auth/register',{
    data:{email:'achievement-' + randomUUID() + '@forge.test',password:'TestPass123!'},
  });
  expect(signup.status()).toBe(201);
  await page.addInitScript(({token,user}) => {
    localStorage.setItem('forge-token',token);
    localStorage.setItem('forge-user',JSON.stringify(user));
  },await signup.json());
  await page.goto('/achievements');
  await page.getByRole('button',{name:'Nový achievement'}).click();
  await page.getByLabel('Název achievementu').fill('Dokončený osobní cíl QA');
  await page.getByLabel('Popis a podmínka').fill('Zkontrolovat skutečně hotovou práci.');
  await page.screenshot({path:testInfo.outputPath('achievement-editor.png'),fullPage:true});
  await page.getByRole('button',{name:'Uložit achievement'}).click();
  await page.getByRole('button',{name:'Potvrdit splnění'}).click();
  await expect(page.getByRole('region',{name:'Vlastní achievementy'}).getByText(/Odemčeno/)).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button',{name:'Potvrdit splnění'})).toHaveCount(0);
  await page.goto('/trophies');
  await expect(page.getByText('Dokončený osobní cíl QA')).toBeVisible();
  await page.getByRole('button',{name:'Režim soukromí'}).click();
  await expect(page.getByText('Dokončený osobní cíl QA')).toHaveCount(0);
});
