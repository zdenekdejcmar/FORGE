import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { qaApiUrl } from '../scripts/qa-environment';
import { join } from 'node:path';

test('filters the illustrated bestiary and reuses a stored custom opponent in another slot', async ({page}) => {
  const signup = await page.request.post(qaApiUrl + '/auth/register', {
    data:{email:'bestiary-' + randomUUID() + '@forge.test',password:'TestPass123!'},
  });
  expect(signup.status()).toBe(201);
  const session = await signup.json();
  await page.addInitScript(({token,user}) => {
    localStorage.setItem('forge-token',token);
    localStorage.setItem('forge-user',JSON.stringify(user));
    localStorage.setItem('forge-guide:dismissed:' + user.id,'1');
  }, session);
  await page.goto('/hunt');
  const main = page.getByRole('group',{name:'Hlavní protivník'});
  await main.getByText('Vybrat z bestiáře',{exact:true}).click();
  const catalog = main.getByRole('region',{name:'Katalog protivníků'});
  await catalog.getByLabel('Hledat protivníka').fill('ledovy kolos');
  await catalog.getByLabel('Druh kreatury').selectOption({label:'Obr'});
  await expect(catalog.getByRole('article')).toHaveCount(1);
  const card = catalog.getByRole('article',{name:'Ledový kolos'});
  await expect(card.locator('.nightfall-creature-image')).toHaveCSS('background-image', /nightfall-bestiary\.jpg/);
  expect((await page.request.get('/art/living-world/nightfall-bestiary.jpg')).ok()).toBe(true);
  const captures = process.env.FORGE_NIGHTFALL_SHOTS;
  if (captures) await page.screenshot({path:join(captures,'bestiary.png'),fullPage:true});
  await catalog.getByText('Vlastní protivníci',{exact:true}).click();
  await catalog.getByLabel('Název vlastního protivníka').fill('Kolos dlouhého týdne');
  await catalog.getByLabel('Podmínka vlastního protivníka').fill('Potvrdit lehčí trénink');
  await catalog.getByLabel('Podoba protivníka').selectOption('ice-colossus');
  await catalog.getByRole('button',{name:'Přidat vlastního protivníka'}).click();
  await expect(catalog.getByRole('status')).toHaveText('Vlastní protivník uložen.');
  await page.reload();
  const side = page.getByRole('group',{name:'Vedlejší I protivník'});
  await side.getByText('Vybrat z bestiáře',{exact:true}).click();
  await side.getByText('Vlastní protivníci',{exact:true}).click();
  await side.getByRole('button',{name:'Použít šablonu Kolos dlouhého týdne'}).click();
  await expect(side.getByLabel('Překážka nebo úkol')).toHaveValue('Kolos dlouhého týdne');
  await expect(side.getByLabel('Podmínka vítězství')).toHaveValue('Potvrdit lehčí trénink');
  await expect(side.getByRole('combobox',{name:'Kreatura',exact:true})).toHaveValue('ice-colossus');
  await expect(page.getByText(/Server potvrdil uložení/)).toBeVisible();
});
