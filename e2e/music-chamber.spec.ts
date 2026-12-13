import { randomUUID } from 'node:crypto';
import { basename, resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { qaApiUrl } from '../scripts/qa-environment';
import { recordings } from '../apps/web/src/features/audio/catalog';
import { alternateProfiles, audioProfiles, synthesizeMusic } from '../apps/web/src/features/audio/synthesis';

async function openChamber(page: Page) {
  const signup = await page.request.post(qaApiUrl + '/auth/register', {
    data: { email:'music-chamber-' + randomUUID() + '@forge.test', password:'TestPass123!' },
  });
  expect(signup.status()).toBe(201);
  const session = await signup.json();
  await page.addInitScript(({token, user}) => {
    localStorage.setItem('forge-token', token);
    localStorage.setItem('forge-user', JSON.stringify(user));
    const key = 'forge-audio:' + user.id;
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ muted:false }));
    const original = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (!this.isConnected) Object.defineProperty(window, 'musicQaPreview', { value:this, configurable:true });
      return original.call(this);
    };
  }, session);
  await page.goto('/citadel');
  await page.getByRole('button', { name:/Hudební komnata/ }).click();
  return page.getByRole('dialog', { name:'Hudební knihovna' });
}

test('Music Chamber keeps valid imports, edits their metadata, and persists favorites and arena assignments', async ({page}, testInfo) => {
  const library = await openChamber(page);
  const wav = Buffer.from(await synthesizeMusic(audioProfiles[0]).arrayBuffer());
  await library.getByLabel(/Importovat vlastní/).setInputFiles([
    { name:'Komnata.wav', mimeType:'application/octet-stream', buffer:wav },
    { name:'Poškozené audio.wav', mimeType:'audio/wav', buffer:Buffer.from('RIFF broken sample') },
  ]);
  const playlist = library.getByLabel('Playlist');
  await expect(library.getByRole('status')).toContainText('Nepodařilo se načíst 1 z 2 souborů');
  await expect(playlist.getByRole('option', {name:'Poškozené audio.wav'})).toHaveCount(0);
  await playlist.selectOption({label:'Komnata.wav'});
  const localId = await playlist.inputValue();
  const detail = library.getByRole('region', {name:'Detail skladby'});
  await expect(detail.getByText('0:13', {exact:true})).toBeVisible();
  await detail.getByText('Upravit popis importované skladby').click();
  await detail.getByLabel('Název', {exact:true}).fill('Místní komnata');
  await detail.getByLabel('Autor', {exact:true}).fill('FORGE QA');
  await detail.getByLabel('Kategorie', {exact:true}).fill('Ambient');
  await detail.getByLabel('Licence', {exact:true}).fill('Vlastní syntéza QA');
  await detail.getByRole('button', {name:'Uložit popis'}).click();
  await expect(detail.getByRole('heading', {name:'Místní komnata'})).toBeVisible();
  await expect(detail.getByText('FORGE QA', {exact:true})).toBeVisible();
  await detail.getByRole('button', {name:'Přidat k oblíbeným'}).click();
  await library.getByText('Přehrávání a lokace', {exact:true}).click();
  await library.getByLabel('Listovat jen oblíbenými').check();
  await library.getByLabel('Lokace pro adaptivní hudbu').selectOption('discipline');
  await library.getByLabel('Skladba pro tuto lokaci').selectOption(localId);
  await page.screenshot({ path:testInfo.outputPath('music-chamber-desktop.png') });
  await page.setViewportSize({ width:375, height:812 });
  await page.screenshot({ path:testInfo.outputPath('music-chamber-mobile.png') });
  await page.setViewportSize({ width:1280, height:720 });
  await detail.getByRole('button', {name:'Přehrát ukázku (15 s)'}).click();
  const previewTime = () => page.evaluate(() => (window as Window & {musicQaPreview?: HTMLAudioElement}).musicQaPreview?.currentTime ?? 0);
  await expect.poll(previewTime).toBeGreaterThan(0);
  await library.getByRole('button', {name:'Zavřít'}).click();
  await expect.poll(() => page.evaluate(() => (window as Window & {musicQaPreview?: HTMLAudioElement}).musicQaPreview?.paused)).toBe(true);

  await page.reload();
  await page.getByRole('button', {name:/Hudební komnata/}).click();
  await expect(playlist).toHaveValue(localId);
  await expect(detail.getByText('Vlastní syntéza QA', {exact:true})).toBeVisible();
  await expect(detail.getByRole('button', {name:'Odebrat z oblíbených'})).toHaveAttribute('aria-pressed', 'true');
  await library.getByText('Přehrávání a lokace', {exact:true}).click();
  await expect(library.getByLabel('Listovat jen oblíbenými')).toBeChecked();
  await library.getByLabel('Lokace pro adaptivní hudbu').selectOption('discipline');
  await expect(library.getByLabel('Skladba pro tuto lokaci')).toHaveValue(localId);
  await library.getByRole('button', {name:'Zavřít'}).click();
  await page.getByRole('button', {name:'Přepnout na adaptivní hudbu'}).click();
  await page.goto('/realms/discipline');
  await expect(page.locator('.audio-settings > summary')).toHaveText('Místní komnata');
  await page.getByRole('button', {name:'Hudební knihovna'}).click();
  await library.getByText('Správa místních souborů').click();
  await library.getByRole('button', {name:'Odebrat Místní komnata'}).click();
  await expect(playlist.getByRole('option', {name:'Místní komnata'})).toHaveCount(0);
  await library.getByText('Přehrávání a lokace', {exact:true}).click();
  await expect(library.getByLabel('Skladba pro tuto lokaci')).toHaveValue('');
});

test('Chromium decodes the complete offline FORGE score', async ({page}) => {
  test.setTimeout(120000);
  await openChamber(page);
  const motifs = [...audioProfiles, ...alternateProfiles];
  for (const profile of motifs) {
    const wave = Buffer.from(await synthesizeMusic(profile).arrayBuffer()).toString('base64');
    const duration = await page.evaluate(async (base64) => {
      const context = new AudioContext();
      try {
        const bytes = Uint8Array.from(atob(base64), (value) => value.charCodeAt(0));
        return (await context.decodeAudioData(bytes.buffer)).duration;
      } finally { await context.close(); }
    }, wave);
    expect(duration, profile.name).toBeCloseTo(profile.notes.length * 4 * profile.beat, 2);
  }
});

test('Chromium plays all seven installed MP3 recordings and an imported Ogg Vorbis sample', async ({page}) => {
  const sample = process.env.FORGE_QA_OGG_FILE;
  test.skip(process.env.FORGE_QA_RECORDED_AUDIO !== '1' || !sample, 'Install the optional soundtrack and set the local CC0 OGG fixture path.');
  test.setTimeout(180000);
  const library = await openChamber(page);
  const playlist = library.getByLabel('Playlist');
  for (const track of recordings) await expect(playlist.getByRole('option', {name:track.name, exact:true})).toHaveCount(1);
  await library.getByLabel(/Importovat vlastní/).setInputFiles(resolve(sample!));
  const imported = basename(sample!);
  await expect(playlist.getByRole('option', {name:imported, exact:true})).toHaveCount(1);

  const audio = page.locator('.forge-audio audio');
  for (const title of [...recordings.map(({name}) => name), imported]) {
    await playlist.selectOption({label:title});
    await library.getByRole('button', {name:'Zavřít'}).click();
    await page.getByRole('button', {name:'Přehrát', exact:true}).click();
    await expect.poll(() => audio.evaluate((node) => !node.paused && node.currentTime > .05), {message:title}).toBe(true);
    await page.getByRole('button', {name:'Pozastavit'}).click();
    await page.getByRole('button', {name:'Hudební knihovna',exact:true}).click();
  }
});
