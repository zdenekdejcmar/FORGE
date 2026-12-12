import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';
import { qaApiUrl } from '../scripts/qa-environment';
import { audioProfiles, synthesizeMusic } from '../apps/web/src/features/audio/synthesis';

test.use({ video:'on' });

test('audio follows navigation, respects focus, and persists imported audio and preferences', async ({ page }) => {
  page.on('pageerror',(error) => console.error('Browser error:',error.message));
  const signup = await page.request.post(`${qaApiUrl}/auth/register`, {
    data: { email: `audio-${randomUUID()}@forge.test`, password: 'TestPass123!' },
  });
  expect(signup.status()).toBe(201);
  const session = await signup.json();
  const headers = { Authorization: `Bearer ${session.token}` };
  expect((await page.request.post(`${qaApiUrl}/character`, { headers, data: { name: 'Audio QA' } })).status()).toBe(201);
  const arena = await page.request.post(`${qaApiUrl}/arenas`, { headers, data: { name: 'Audio test', slug: 'audio' } });
  expect(arena.status()).toBe(201);
  const quest = await page.request.post(`${qaApiUrl}/quests`, {
    headers, data: { arenaId: (await arena.json()).id, title: 'Audio quest', type: 'DAILY', difficulty: 'NORMAL', xpReward: 300 },
  });
  expect(quest.status()).toBe(201);
  await page.addInitScript(({ token, user }) => {
    localStorage.setItem('forge-token', token);
    localStorage.setItem('forge-user', JSON.stringify(user));
    const instances: HTMLAudioElement[] = [];
    Object.defineProperty(window,'outgoingAudio',{value:instances});
    const NativeAudio = window.Audio;
    const observed = { crossfade:false };
    Object.defineProperty(window,'observedAudio',{value:observed});
    window.Audio = class extends NativeAudio {
      constructor(src?: string) {
        super(src);
        instances.push(this);
        this.addEventListener('volumechange',()=>{
          const incoming=document.querySelector('audio');
          if (incoming && !incoming.paused && !this.paused && incoming.volume>0 && this.volume>0) observed.crossfade=true;
        });
      }
    };
  }, session);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');

  const audio = page.locator('audio');
  await expect(page.getByRole('button', { name: 'Přehrát', exact: true })).toBeVisible();
  expect(await audio.evaluate((element) => element.paused)).toBe(true);
  await page.getByRole('button', { name: 'Vstoupit se zvukem' }).click();
  await expect.poll(() => audio.evaluate((element) => element.currentTime)).toBeGreaterThan(0);
  await expect.poll(() => audio.evaluate((element) => element.muted)).toBe(false);
  const source = await audio.getAttribute('src');

  await page.getByRole('link', { name: 'Questy', exact: true }).click();
  await expect(page).toHaveURL(/\/quests$/);
  await expect(audio).toHaveAttribute('src', source!);
  await expect(page.getByRole('button', { name: 'Pozastavit' })).toBeVisible();
  await page.getByRole('navigation',{name:'Hlavní navigace'}).getByRole('link',{name:'Arény',exact:true}).click();
  await page.getByRole('link',{name:/Mystic/}).click();
  await expect(page.locator('.audio-settings > summary')).toHaveText('Mystic Sanctuary');
  await expect.poll(() => audio.getAttribute('src')).not.toBe(source);
  await expect.poll(() => page.evaluate(() => {
    const decks = (window as unknown as {outgoingAudio:HTMLAudioElement[]}).outgoingAudio;
    return decks.length > 0;
  })).toBe(true);
  await expect.poll(()=>page.evaluate(()=>(window as unknown as {observedAudio:{crossfade:boolean}}).observedAudio.crossfade)).toBe(true);
  await page.getByRole('button',{name:'Uzamknout aktuální skladbu'}).click();
  await page.getByRole('navigation',{name:'Hlavní navigace'}).getByRole('link',{name:'Questy',exact:true}).click();
  await expect(page.locator('.audio-settings > summary')).toHaveText('Mystic Sanctuary');
  await page.getByRole('button',{name:'Přepnout na adaptivní hudbu'}).click();
  await expect(page.locator('.audio-settings > summary')).toHaveText('Obsidian Dragon');
  await expect.poll(() => audio.evaluate((element) => element.paused)).toBe(false);
  await expect.poll(() => page.evaluate(() => {
    const decks = (window as unknown as {outgoingAudio:HTMLAudioElement[]}).outgoingAudio;
    return decks.every((deck) => deck.paused);
  })).toBe(true);
  await page.getByRole('button', { name: 'Dokončit quest', exact: true }).click();
  const reward = page.getByRole('complementary', { name: 'Herní odměna' });
  await expect(reward.getByText('Nová úroveň 2')).toBeVisible();
  await expect(reward.getByText('+300 XP')).toBeVisible();
  await expect(reward).toHaveCSS('animation-name', 'none');
  await reward.getByRole('button', { name: 'Přeskočit' }).click();
  await expect(reward).toHaveCount(0);

  await page.getByRole('button', { name: 'Další skladba' }).click();
  const settings = page.getByRole('contentinfo', { name: 'Ovládání zvuku' });
  await settings.getByRole('button',{name:'Hudební knihovna'}).click();
  const library=page.getByRole('dialog',{name:'Hudební knihovna'});
  await expect(library.getByLabel('Playlist')).toHaveValue('sanctuary');
  const wave = Buffer.from(await synthesizeMusic(audioProfiles[0]).arrayBuffer());
  await library.getByLabel(/Importovat vlastní/).setInputFiles({ name: 'Original-QA.wav', mimeType: 'audio/wav', buffer: wave });
  await expect(library.getByLabel('Playlist').getByRole('option', { name: 'Original-QA.wav' })).toHaveCount(1);
  await library.getByRole('button',{name:'Zavřít'}).click();
  await page.locator('.audio-settings > summary').click();
  await settings.getByLabel('Hudba', { exact: true }).fill('24');
  await settings.getByLabel('Režim soustředění').check();
  await expect.poll(() => audio.evaluate((element) => element.paused)).toBe(true);
  await expect(settings.getByRole('button', { name: 'Přehrát', exact: true })).toBeDisabled();
  await page.reload();
  await page.locator('.audio-settings > summary').click();
  await expect(settings.getByLabel('Režim soustředění')).toBeChecked();
  await expect(settings.getByLabel('Hudba', { exact: true })).toHaveValue('24');
  await settings.getByRole('button',{name:'Hudební knihovna'}).click();
  await expect(library.getByLabel('Playlist').getByRole('option', { name: 'Original-QA.wav' })).toHaveCount(1);
  await library.getByRole('button',{name:'Zavřít'}).click();
  await settings.getByLabel('Režim soustředění').uncheck();
  await settings.getByRole('button', { name: 'Ztlumit' }).click();
  await expect.poll(() => audio.evaluate((element) => element.muted)).toBe(true);

  await page.getByRole('navigation', { name: 'Hlavní navigace' }).getByRole('link', { name: 'Výbava', exact: true }).click();
  await page.getByRole('button', { name: 'Nasadit Strážce výhně' }).click();
  await expect(page.getByRole('button', { name: 'Sundat Strážce výhně' })).toBeVisible();
  await page.getByRole('navigation', { name: 'Hlavní navigace' }).getByRole('link', { name: 'Domů', exact: true }).click();
  await page.reload();
  await expect(page.getByText('Strážce výhně', { exact: true })).toBeVisible();
});

test('silent entry never starts music and explicit controls can start and pause it',async({page})=>{
  const signup=await page.request.post(`${qaApiUrl}/auth/register`,{data:{email:`quiet-${randomUUID()}@forge.test`,password:'TestPass123!'}});
  expect(signup.status()).toBe(201);
  const session=await signup.json();
  expect((await page.request.post(`${qaApiUrl}/character`,{headers:{Authorization:`Bearer ${session.token}`},data:{name:'Quiet QA'}})).status()).toBe(201);
  await page.addInitScript(({token,user})=>{
    localStorage.setItem('forge-token',token);
    localStorage.setItem('forge-user',JSON.stringify(user));
    localStorage.setItem('forge-guide:dismissed:'+user.id,'1');
  },session);
  await page.goto('/');
  const audio=page.locator('audio');
  await page.getByRole('button',{name:'Vstoupit potichu'}).click();
  await expect(page.getByRole('region',{name:'Enter the Realm'})).toHaveCount(0);
  await page.getByRole('navigation',{name:'Hlavní navigace'}).getByRole('link',{name:'Questy',exact:true}).click();
  expect(await audio.evaluate((element)=>element.paused&&element.muted)).toBe(true);
  await page.getByRole('button',{name:'Zapnout zvuk'}).click();
  await page.getByRole('button',{name:'Přehrát',exact:true}).click();
  await expect.poll(()=>audio.evaluate((element)=>element.currentTime)).toBeGreaterThan(0);
  await page.getByRole('button',{name:'Pozastavit'}).click();
  await expect.poll(()=>audio.evaluate((element)=>element.paused)).toBe(true);
  await page.reload();
  expect(await audio.evaluate((element)=>element.paused)).toBe(true);
});
