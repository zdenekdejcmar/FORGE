import { randomUUID } from 'node:crypto';
import { expect,test } from '@playwright/test';
import { qaApiUrl } from '../scripts/qa-environment';

test.use({video:'on'});

test('cosmetics rotate after refresh, preserve fixed choice, animate preview and leave progression alone',async ({page})=>{
  const signup=await page.request.post(qaApiUrl+'/auth/register',{data:{email:'cinematic-'+randomUUID()+'@forge.test',password:'TestPass123!'}});
  expect(signup.ok()).toBeTruthy();
  const {token,user}=await signup.json();
  const headers={Authorization:'Bearer '+token};
  expect((await page.request.post(qaApiUrl+'/character',{headers,data:{name:'Cinematic QA'}})).ok()).toBeTruthy();
  await page.addInitScript(({token,user})=>{
    localStorage.setItem('forge-token',token);
    localStorage.setItem('forge-user',JSON.stringify(user));
  },{token,user});
  const progress=async()=>await (await page.request.get(qaApiUrl+'/progress/character',{headers})).json();
  const initial=await progress();
  await page.goto('/settings');
  await page.getByRole('button',{name:'Použít preset Obsidian Dragon'}).click();
  await page.getByLabel('Rotace tapety').selectOption('refresh');
  const root=page.locator('.obs-shell');
  const medallion=page.locator('.cinematic-preview [data-symbol]');
  const original=await medallion.getAttribute('data-symbol');
  const art=await root.getAttribute('data-wallpaper-variant');
  await page.getByLabel('Materiály').selectOption('premium');
  expect(await medallion.getAttribute('data-symbol')).toBe(original);
  await page.reload();
  await expect(medallion).not.toHaveAttribute('data-symbol',original!);
  await expect(root).not.toHaveAttribute('data-wallpaper-variant',art!);
  await page.getByLabel('Uzamčený emblém').selectOption('ouroboros');
  await page.reload();
  await expect(medallion).toHaveAttribute('data-symbol','ouroboros');
  await page.getByRole('button',{name:'Náhled oslavy'}).click();
  const notice=page.getByRole('complementary',{name:'Herní odměna'});
  await expect(notice.getByText('Ukázka bez odměny')).toBeVisible();
  await expect.poll(()=>notice.evaluate((node)=>node.getAnimations({subtree:true}).some((animation)=>
    animation instanceof CSSAnimation && animation.animationName==='cinematic-victory' && Number(animation.currentTime)>0,
  ))).toBe(true);
  await notice.getByRole('button',{name:'Přeskočit'}).click();
  await page.getByLabel('Dekorativní animace').uncheck();
  await expect(root).toHaveAttribute('data-decor-motion','false');
  await page.getByLabel('Dekorativní animace').check();
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(root).toHaveAttribute('data-decor-motion','false');
  await page.goto('/realms/mystic');
  await expect(page.locator('#tracker [data-symbol]')).toHaveAttribute('data-symbol','ouroboros');
  await expect(page.getByText('Čas závazku je skrytý')).toBeVisible();
  expect(await progress()).toEqual(initial);
});
