import { randomUUID } from 'node:crypto';
import { expect,test } from '@playwright/test';
import { qaApiUrl } from '../scripts/qa-environment';

test('weekly raid retains completed steps after a move and reload', async ({page},testInfo) => {
  const signup = await page.request.post(qaApiUrl + '/auth/register',{
    data:{email:'raid-' + randomUUID() + '@forge.test',password:'TestPass123!'},
  });
  expect(signup.status()).toBe(201);
  const session = await signup.json();
  await page.addInitScript(({token,user}) => {
    localStorage.setItem('forge-token',token);
    localStorage.setItem('forge-user',JSON.stringify(user));
    localStorage.setItem('forge-guide:dismissed:' + user.id,'1');
  },session);
  await page.goto('/hunt?tab=raid');
  await page.getByRole('button',{name:'Naplánovat týdenní raid'}).click();
  await page.getByLabel('Název nového raidu').fill('Týdenní zkouška QA');
  await page.getByLabel('Pondělí raidu').fill('2026-12-14');
  const main = page.getByRole('group',{name:'Hlavní protivník · fáze 1'});
  await main.getByLabel('Název fáze').fill('Příprava');
  await main.getByLabel('Podmínka 1').fill('Ověřit plán');
  await page.getByRole('button',{name:'Přidat fázi'}).click();
  const side = page.getByRole('group',{name:'Vedlejší protivník · fáze 2'});
  await side.getByLabel('Název fáze').fill('Provedení');
  await side.getByLabel('Podmínka 1').fill('Provést ověřený krok');
  await page.getByRole('button',{name:'Uložit nový raid'}).click();
  await expect(page.getByRole('heading',{name:'Týdenní zkouška QA'})).toBeVisible();
  await page.getByRole('button',{name:'Potvrdit splnění: Ověřit plán'}).click();
  await expect(page.getByText('1 z 2 splněných podmínek')).toBeVisible();
  await page.getByLabel('Přesunout na pondělí').fill('2026-12-21');
  await page.getByRole('button',{name:'Přesunout raid'}).click();
  await expect(page.getByText('2026-12-21 až 2026-12-27 · Rozpracováno')).toBeVisible();
  await page.reload();
  const history = page.getByLabel('Historie raidů');
  await history.selectOption({label:'2026-12-21 · Týdenní zkouška QA · Rozpracováno'});
  await expect(page.getByText('1 z 2 splněných podmínek')).toBeVisible();
  await page.screenshot({path:testInfo.outputPath('weekly-raid.png'),fullPage:true});
  await page.getByRole('button',{name:'Potvrdit splnění: Provést ověřený krok'}).click();
  await page.getByRole('button',{name:'Dokončit raid',exact:true}).click();
  await expect(page.getByText('2026-12-21 až 2026-12-27 · Dokončeno')).toBeVisible();
});
