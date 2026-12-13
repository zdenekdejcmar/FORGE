import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';
import { qaApiUrl } from '../scripts/qa-environment';

const stage = process.env.FORGE_VISUAL_STAGE;
const directory = process.env.FORGE_VISUAL_DIR ?? '.tmp/obsidian-visual';
const viewports = [[1920,1080],[1440,900],[1280,800],[768,1024],[375,812]] as const;
const pages = [
  ['dashboard','/'], ['questy','/quests'], ['areny','/arenas'], ['vybava','/inventory'],
  ['warrior','/warrior/bench'], ['mystic','/realms/mystic'], ['trenink','/realms/warrior'],
  ['developer','/realms/developer'], ['rockstar','/realms/rockstar'], ['sovereign','/realms/sovereign'],
  ['discipline','/realms/discipline'], ['kronika','/journal'], ['checkin','/checkins'],
] as const;

test('Obsidian UI screenshot matrix with synthetic data', async ({ page }) => {
  test.skip(stage !== 'before' && stage !== 'after', 'Run with FORGE_VISUAL_STAGE=before or after.');
  test.setTimeout(240_000);
  const credentials = { email: `visual-${randomUUID()}@forge.test`, password: 'TestPass123!' };
  const response = await page.request.post(`${qaApiUrl}/auth/register`, { data: credentials });
  expect(response.status()).toBe(201);
  const session = await response.json();
  const headers = { Authorization: `Bearer ${session.token}` };
  const post = (path: string, data?: object) => page.request.post(qaApiUrl + path, { headers, data });
  expect((await post('/character', { name: 'Asiru · QA', title: 'Strážce výhně', archetype: 'Gnostik' })).ok()).toBeTruthy();
  const arena = await post('/arenas', { name: 'Výheň', slug: 'vyhen' });
  const arenaId = (await arena.json()).id;
  for (const [lift, grams] of [['bench',75000],['squat',100000],['deadlift',150000]]) {
    expect((await post('/warrior/performances', { id: randomUUID(), lift, grams, performedOn: '2025-01-02' })).ok()).toBeTruthy();
  }
  const quest = await post('/quests', { arenaId, title: 'Napsat první kapitolu', type: 'DAILY', difficulty: 'NORMAL', xpReward: 50 });
  expect(quest.ok()).toBeTruthy();
  expect((await post('/daily/checkin', { questId: (await quest.json()).id, energy: 4, states: { SLEEP: 'REST' } })).ok()).toBeTruthy();
  const kingdom = stage === 'after' && directory.endsWith('living-kingdom-visual');
  if (stage === 'after' && /(?:living-world|cinematic-soul|living-kingdom)-visual$/.test(directory)) {
    const day = await (await page.request.get(qaApiUrl + '/private/hunt',{headers})).json();
    const target = {title:'Popsat další krok v projektu', condition:'Jeden zapsaný krok', difficulty:'HARD', arenaId,
      questId:null,creatureId:'golem',source:'forge-original'};
    expect((await page.request.put(qaApiUrl + '/private/hunt/morning',{headers,data:{day:day.day,revision:0,value:{main:target}}})).ok()).toBeTruthy();
    const win = {result:'Dokončený návrh první kapitoly',arenaId,questId:null,plannedSlot:null,creatureId:'construct',source:'forge-original'};
    expect((await page.request.put(qaApiUrl + '/private/hunt/evening',{headers,data:{day:day.day,revision:0,
      value:{wins:{main:win},gratitude:'Čas na tvorbu',reflection:'',lesson:'',mood:'Klid'}}})).ok()).toBeTruthy();
  }
  if (kingdom) {
    const starter = await post('/quests',{arenaId,title:'Odměna pro snímek náhrdelníku',type:'SIDE',difficulty:'NORMAL',xpReward:1300});
    expect(starter.ok()).toBeTruthy();
    expect((await post('/quests/' + (await starter.json()).id + '/complete')).ok()).toBeTruthy();
    expect((await page.request.put(qaApiUrl+'/inventory/title',{headers,data:{itemId:'forge-warden'}})).ok()).toBeTruthy();
  }
  await page.addInitScript(({token,user,cinematic}) => {
    localStorage.setItem('forge-token',token);
    localStorage.setItem('forge-user',JSON.stringify(user));
    localStorage.setItem('forge-guide:dismissed:' + user.id,'1');
    if (cinematic) localStorage.setItem('forge-cinematic:' + user.id, JSON.stringify({
      dynamic:true, symbolMode:'fixed', symbol:'dragon', wallpaperMode:'fixed', wallpaper:'moonrise',
      ambient:'cinematic', material:'cinematic', atmosphere:true, variation:true,
    }));
  }, { ...session, cinematic: directory.endsWith('cinematic-soul-visual') });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width,height] of viewports) {
    await page.setViewportSize({width,height});
    const screens = width === 1920 || width === 375
      ? [...pages, ...(stage === 'after' ? [['postava','/character'],['achievementy','/achievements'],['statistiky','/stats'],['integrace','/integrations'],['nastaveni','/settings'],
        ['daily-hunt','/hunt'],['bestiar','/hunt?tab=history']] : [])]
      : [pages[0],pages[2]];
    for (const [name,url] of screens) {
      await page.goto(url);
      await page.waitForLoadState('networkidle');
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(async () => {
        await Promise.all([...document.querySelectorAll<HTMLImageElement>('img')].map(async (image) => {
          image.loading = 'eager';
          await image.decode().catch(() => undefined);
        }));
      });
      if (stage === 'after' && (name === 'dashboard' || name === 'areny')) {
        expect.soft(await page.locator('.realm-link img').evaluateAll((images) =>
          images.every((image) => (image as HTMLImageElement).naturalWidth > 0),
        )).toBeTruthy();
      }
      if (stage === 'after') expect.soft(await page.evaluate(() => document.documentElement.scrollWidth), `${name} ${width}px`).toBeLessThanOrEqual(width);
      await page.screenshot({path: `${directory}/${stage}/${width}x${height}/${name}.png`,fullPage:true});
      if (kingdom && name === 'dashboard') {
        const art = page.locator('.obs-realm-art-current');
        await expect(art).toHaveAttribute('src','/art/living-world/living-kingdom.jpg');
        await expect.poll(() => art.evaluate((node) => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
        await expect(page.locator('.obs-realm-backdrop')).toHaveCSS('position','fixed');
        await page.screenshot({path:`${directory}/${stage}/${width}x${height}/viewport.png`});
      }
    }
    if (stage === 'after' && (width === 1920 || width === 375)) {
      await page.goto('/');
      if (kingdom) {
        await page.getByRole('button',{name:'RED ALERT'}).click();
        await expect(page.getByRole('heading',{name:'Odlož telefon'})).toBeVisible();
        await page.screenshot({path:`${directory}/${stage}/${width}x${height}/red-alert.png`});
        await page.getByRole('dialog',{name:'RED ALERT'}).getByRole('button',{name:'Zavřít'}).click();
      }
      await page.getByRole('button', { name: 'Odkrýt' }).click();
      const personalCommitment = page.getByText('Osobní závazek', { exact: true });
      await expect(personalCommitment).toBeVisible();
      await page.screenshot({path: `${directory}/${stage}/${width}x${height}/tracker.png`,fullPage:true});
      await page.getByRole('button', { name: 'Režim soukromí' }).click();
      await expect(personalCommitment).toHaveCount(0);
      await page.getByRole('button', { name: 'Režim soukromí' }).click();
      await page.goto('/settings');
      await page.locator('.audio-settings > summary').click();
      await page.screenshot({path: `${directory}/${stage}/${width}x${height}/audio.png`,fullPage:true});
      if (width === 375) {
        await page.locator('.audio-settings > summary').click();
        await page.getByRole('navigation', { name:'Mobilní navigace' }).getByRole('button', { name:'Další' }).click();
        await expect(page.getByRole('dialog',{name:'Další sekce'})).toBeVisible();
        await page.screenshot({path: `${directory}/${stage}/${width}x${height}/mobilni-menu.png`});
      }
    }
  }
});
