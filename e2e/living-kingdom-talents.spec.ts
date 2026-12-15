import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { qaApiUrl } from '../scripts/qa-environment';

test('a custom talent keeps its evidence and rank after reload and respects Privacy Mode', async ({page}, testInfo) => {
  const signup = await page.request.post(qaApiUrl + '/auth/register', {
    data:{email:'talent-' + randomUUID() + '@forge.test',password:'TestPass123!'},
  });
  expect(signup.status()).toBe(201);
  const session = await signup.json();
  await page.addInitScript(({token,user}) => {
    localStorage.setItem('forge-token',token);
    localStorage.setItem('forge-user',JSON.stringify(user));
    localStorage.setItem('forge-guide:dismissed:' + user.id,'1');
  }, session);
  await page.goto('/citadel');
  await page.getByRole('link',{name:/Observatoř talentů/}).click();
  await page.getByRole('button',{name:'Warrior',exact:true}).click();
  await page.getByRole('button',{name:'Vlastní talent'}).click();
  await page.getByRole('textbox',{name:'Název talentu'}).fill('Technika QA');
  await page.getByRole('button',{name:'Uložit talent'}).click();
  const skill = page.getByRole('article').filter({has:page.getByRole('heading',{name:'Technika QA'})});
  await expect(skill.getByText('Stupeň 0 · 0 talentových XP')).toBeVisible();
  await skill.getByRole('button',{name:'Přidat doklad'}).click();
  await page.getByRole('textbox',{name:'Co bylo dokončeno nebo kde je výstup'}).fill('Syntetický doklad povedeného cviku.');
  await page.getByRole('button',{name:'Uložit doklad'}).click();
  await expect(skill.getByText('Stupeň 1 · 1 talentových XP')).toBeVisible();
  await page.reload();
  await page.getByRole('button',{name:'Warrior',exact:true}).click();
  await skill.getByText('Historie dokladů').click();
  await expect(skill.getByText('Syntetický doklad povedeného cviku.')).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({path:testInfo.outputPath('talents-desktop.png'),fullPage:true});
  await page.setViewportSize({width:375,height:812});
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({path:testInfo.outputPath('talents-mobile.png'),fullPage:true});
  await page.getByRole('button',{name:'Režim soukromí'}).click();
  await expect(page.getByText('Doklady a talenty jsou v režimu soukromí skryté.')).toBeVisible();
  await expect(skill).toHaveCount(0);
});
