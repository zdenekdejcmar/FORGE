import { randomUUID } from 'node:crypto';
import { expect,test } from '@playwright/test';
import { qaApiUrl } from '../scripts/qa-environment';

test('ranks and remembers creatures, records a different evening and opens RED ALERT offline',async ({page,context}) => {
  const signup = await page.request.post(qaApiUrl + '/auth/register',{
    data:{email:'hunt-e2e-' + randomUUID() + '@forge.test',password:'TestPass123!'},
  });
  expect(signup.status()).toBe(201);
  const session = await signup.json();
  const headers = {Authorization:'Bearer ' + session.token};
  expect((await page.request.post(qaApiUrl + '/character',{headers,data:{name:'Living World QA'}})).ok()).toBeTruthy();
  await page.addInitScript(({token,user}) => {
    localStorage.setItem('forge-token',token);
    localStorage.setItem('forge-user',JSON.stringify(user));
  },session);
  await page.goto('/hunt');
  const main = page.getByRole('group',{name:'Hlavní protivník'});
  const secondary = [page.getByRole('group',{name:'Vedlejší I protivník'}),page.getByRole('group',{name:'Vedlejší II protivník'})];
  await main.getByLabel('Překážka nebo úkol').fill('Složitý technický problém s API');
  await main.getByLabel('Podmínka vítězství').fill('Popsaná reprodukce problému');
  await main.getByRole('button',{name:'Přiřadit podle textu'}).click();
  await expect(main.getByLabel('Kreatura')).toHaveValue('golem');
  for (const [index,slot] of secondary.entries()) {
    await slot.getByLabel('Překážka nebo úkol').fill('Vedlejší překážka ' + index);
    await slot.getByLabel('Podmínka vítězství').fill('Jedna konkrétní změna');
  }
  await page.getByRole('button',{name:'Uložit ranní plán'}).click();
  await expect(page.getByRole('status').filter({hasText:'Server potvrdil uložení'})).toBeVisible();
  await page.reload();
  await expect(main.getByLabel('Kreatura')).toHaveValue('golem');
  await page.getByRole('link',{name:'Večerní výsledky'}).click();
  const win = page.getByRole('group',{name:'Hlavní vítězství'});
  await win.getByLabel('Skutečný výsledek').fill('Skutečná odpolední procházka');
  await win.getByLabel('Kreatura').selectOption('frost');
  await page.getByLabel('Vděčnost',{exact:true}).fill('Příjemný společný čas');
  await page.getByRole('button',{name:'Uložit skutečné výsledky'}).click();
  await expect(page.getByText('Uloženo',{exact:true})).toBeVisible();
  await page.getByRole('link',{name:'Síň a bestiář'}).click();
  await expect(page.getByText('Skutečná odpolední procházka',{exact:true})).toBeVisible();
  await expect(page.getByText('Vítězství 1 · Ranní setkání 0')).toBeVisible();
  await page.getByRole('button',{name:'Režim soukromí'}).click();
  await expect(page.getByText('Skutečná odpolední procházka',{exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Režim soukromí'}).click();
  await page.setViewportSize({width:375,height:812});
  await expect(page.getByRole('button',{name:'RED ALERT'}).getByText('RED ALERT')).toBeVisible();
  await context.setOffline(true);
  await page.getByRole('button',{name:'RED ALERT'}).click();
  const alert = page.getByRole('dialog',{name:'RED ALERT'});
  await expect(alert.getByRole('heading',{name:'Odlož telefon'})).toBeVisible();
  await alert.getByText('Soukromá poznámka',{exact:true}).click();
  await alert.getByLabel('Co se právě děje? (volitelné)').fill('Text zůstává v rozepsaném dialogu');
  await alert.getByRole('button',{name:'Přeskočit krok'}).click();
  await expect(alert.getByRole('heading',{name:'Změň prostředí'})).toBeVisible();
  await alert.getByRole('button',{name:'Pokračovat'}).click();
  await alert.getByRole('button',{name:'Zapnout dechový průvodce'}).click();
  await expect(alert.getByText('Nádech · Výdech')).toBeVisible();
  await alert.getByRole('button',{name:'Pokračovat'}).click();
  await alert.getByRole('button',{name:'Spustit 10 minut'}).click();
  await expect(alert.getByLabel('Zbývající čas')).toHaveText(/^(?:10:00|9:[0-5]\d)$/);
  expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain('Text zůstává');
  await alert.getByRole('button',{name:'Pokračovat'}).click();
  await alert.getByRole('button',{name:'Ukončit protokol'}).click();
  await page.getByRole('button',{name:'RED ALERT'}).click();
  await alert.getByText('Soukromá poznámka',{exact:true}).click();
  await expect(alert.getByLabel('Co se právě děje? (volitelné)')).toHaveValue('');
});
