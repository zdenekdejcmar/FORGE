import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { qaApiUrl } from '../scripts/qa-environment';

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } });

async function createHero(page: Page) {
  const signup = await page.request.post(qaApiUrl + '/auth/register', {
    data: { email: 'ascension-qa-' + randomUUID() + '@forge.test', password: 'TestPass123!' },
  });
  expect(signup.status()).toBe(201);
  const session = await signup.json();
  const headers = { Authorization: 'Bearer ' + session.token };
  expect((await page.request.post(qaApiUrl + '/character', { headers, data: { name: 'Citadel QA' } })).status()).toBe(201);
  await page.addInitScript(({token, user}) => {
    localStorage.setItem('forge-token', token);
    localStorage.setItem('forge-user', JSON.stringify(user));
    localStorage.setItem('forge-guide:dismissed:' + user.id, '1');
  }, session);
  return headers;
}

test('Daily Hunt restores incomplete drafts and protects a newer server revision', async ({page}) => {
  const headers = await createHero(page);
  await page.goto('/hunt');
  const mainSlot = page.getByRole('group', {name:'Hlavní protivník'});
  const title = mainSlot.getByLabel('Překážka nebo úkol');
  const condition = mainSlot.getByLabel('Podmínka vítězství');
  await title.fill('QA rozepsaný záměr');
  await expect(page.getByText('Rozepsaný plán je uložený v tomto prohlížeči.')).toBeVisible();
  await page.getByRole('link', {name:'Večerní výsledky'}).click();
  await page.getByRole('link', {name:'Ranní plán'}).click();
  await expect(title).toHaveValue('QA rozepsaný záměr');
  await page.reload();
  await expect(title).toHaveValue('QA rozepsaný záměr');
  await condition.fill('QA splněná podmínka');
  await expect(page.getByText(/Server potvrdil uložení v \d{1,2}:\d{2}/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/Server potvrdil uložení v \d{1,2}:\d{2}/)).toBeVisible();

  const hunt = qaApiUrl + '/private/hunt';
  const stored = await (await page.request.get(hunt, {headers})).json();
  const newer = {...stored.morning.value.main, title:'QA novější verze'};
  const update = await page.request.put(hunt + '/morning', {
    headers, data:{day:stored.day, revision:stored.morning.revision, value:{main:newer}},
  });
  expect(update.status()).toBe(200);
  await page.clock.install();
  await title.fill('QA souběžný koncept');
  await page.clock.runFor(950);
  await expect(page.getByRole('button', {name:'Načíst aktuální revizi serveru'})).toBeVisible();
  await expect(title).toHaveValue('QA souběžný koncept');
  await page.getByRole('button', {name:'Načíst aktuální revizi serveru'}).click();
  await page.getByRole('button', {name:'Zahodit koncept a použít serverovou verzi'}).click();
  await expect(title).toHaveValue('QA novější verze');
});

test.describe('Character Chamber in Chromium', () => {
  test('opens the 3D model, crops a local portrait and offers the dashboard 2D fallback', async ({page}, testInfo) => {
    await createHero(page);
    await page.emulateMedia({ reducedMotion:'reduce' });
    await page.goto('/character');
    const chamber = page.getByRole('region', {name:'Character Chamber'});
    const canvas = chamber.getByRole('img', {name:'Interaktivní trojrozměrná postava'});
    await expect(canvas).toHaveCount(0);
    await chamber.getByRole('button', {name:'Zapnout 3D'}).click();
    await expect(canvas).toBeVisible();
    await chamber.getByLabel('Kvalita 3D').selectOption('high');
    await expect(canvas).toHaveAttribute('data-quality','high');
    await chamber.getByRole('button', {name:'Obličej',exact:true}).click();
    await chamber.getByRole('button', {name:'Otočit doprava'}).press('Enter');
    await chamber.getByRole('button', {name:'Přiblížit'}).click();
    await chamber.getByRole('button', {name:'Obnovit kameru'}).click();
    await chamber.getByRole('button', {name:'Vzhled'}).click();
    await chamber.getByLabel('Vousy').uncheck();
    await chamber.getByLabel('Účes').selectOption('swept');
    await page.reload();
    await chamber.getByRole('button', {name:'Vzhled'}).click();
    await expect(chamber.getByLabel('Vousy')).not.toBeChecked();
    await expect(chamber.getByLabel('Účes')).toHaveValue('swept');
    await chamber.getByRole('button', {name:'Zapnout 3D'}).click();
    await canvas.scrollIntoViewIfNeeded();
    await page.screenshot({path:testInfo.outputPath('character-desktop.png')});
    await page.setViewportSize({width:375, height:812});
    await expect(canvas).toBeVisible();
    await expect(canvas).toHaveAttribute('data-quality','low');
    await canvas.scrollIntoViewIfNeeded();
    await page.screenshot({path:testInfo.outputPath('character-mobile.png')});
    await chamber.getByRole('button', {name:'Vypnout 3D'}).click();
    await expect(canvas).toHaveCount(0);
    await chamber.getByRole('button', {name:'Zapnout 3D'}).click();
    await expect(canvas).toBeVisible();
    const portrait = await page.evaluate(() => {
      const sample = document.createElement('canvas');
      sample.width = 60;
      sample.height = 32;
      return sample.toDataURL('image/png').split(',')[1];
    });
    await chamber.getByText('Lokální portrét a referenční fotografie').click();
    await chamber.getByLabel('Profilový portrét').setInputFiles({
      name:'portrait-qa.png', mimeType:'image/png', buffer:Buffer.from(portrait, 'base64'),
    });
    await expect(chamber.getByRole('img', {name:'Náhled výřezu'})).toBeVisible();
    await expect(chamber.getByRole('img', {name:'Profilový portrét'})).toHaveCount(0);
    await chamber.getByLabel('Vodorovné zarovnání').fill('65');
    await chamber.getByRole('button',{name:'Uložit výřez'}).click();
    await expect(chamber.getByRole('img', {name:'Profilový portrét'})).toBeVisible();
    await page.goto('/');
    const preview = page.getByRole('region',{name:'Náhled postavy'});
    await expect(preview.getByRole('img', {name:'Vlastní profilový portrét'})).toBeVisible();
    await expect(preview.getByRole('img', {name:'Interaktivní trojrozměrná postava'})).toHaveCount(0);
    await preview.getByRole('button',{name:'Zapnout 3D'}).click();
    await expect(preview.getByRole('img', {name:'Interaktivní trojrozměrná postava'})).toBeVisible();
    await preview.getByRole('button',{name:'Vypnout 3D'}).click();
    await expect(preview.getByRole('img', {name:'Vlastní profilový portrét'})).toBeVisible();
    await preview.getByRole('button',{name:'Zapnout 3D'}).click();
    await preview.getByRole('img', {name:'Interaktivní trojrozměrná postava'}).dispatchEvent('webglcontextlost');
    await expect(preview.getByRole('status')).toContainText('WebGL není dostupné');
    await expect(preview.getByRole('img', {name:'Vlastní profilový portrét'})).toBeVisible();
  });
});

test('Citadel opens the music library and a local WAV plays after reload', async ({page}) => {
  await createHero(page);
  const sampleRate = 8000;
  const bytes = 2 * sampleRate * 6;
  const wav = Buffer.alloc(44 + bytes);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(sampleRate, 24);
  wav.writeUInt32LE(sampleRate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(bytes, 40);
  for (let offset = 0; offset < bytes; offset += 2) {
    wav.writeInt16LE(Math.round(1000 * Math.sin(Math.PI * 2 * 330 * offset / 2 / sampleRate)), 44 + offset);
  }
  await page.goto('/citadel');
  await expect(page.getByRole('navigation', {name:'Portály do arén'}).getByRole('link')).toHaveCount(6);
  await page.getByRole('link', {name:/Útočiště společníků/}).click();
  await expect(page.getByLabel('Slot')).toHaveValue('companion');
  await page.goBack();
  await page.getByRole('button', {name:/Hudební komnata/}).click();
  const library = page.getByRole('dialog', {name:'Hudební knihovna'});
  await library.getByLabel('Importovat vlastní nebo licencované audio').setInputFiles({
    name:'qa-tone.wav', mimeType:'application/octet-stream', buffer:wav,
  });
  await library.getByLabel('Playlist').selectOption({label:'qa-tone.wav'});
  await library.getByRole('button', {name:'Zavřít'}).click();
  await page.reload();
  await page.getByRole('button', {name:/Hudební komnata/}).click();
  await expect(library.getByLabel('Playlist').locator('option:checked')).toHaveText('qa-tone.wav');
  await library.getByRole('button', {name:'Zavřít'}).click();
  await page.getByRole('button', {name:'Přehrát',exact:true}).click();
  await expect.poll(() => page.locator('audio').evaluate(audio => (audio as HTMLAudioElement).currentTime)).toBeGreaterThan(0);
});
