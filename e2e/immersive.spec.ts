import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';
import { qaApiUrl } from '../scripts/qa-environment';
import { audioProfiles, synthesizeMusic } from '../apps/web/src/features/audio/synthesis';

test('audio follows navigation, respects focus, and persists imported audio and preferences', async ({ page }) => {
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
  }, session);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');

  const audio = page.locator('audio');
  await expect(page.getByRole('button', { name: 'Přehrát', exact: true })).toBeVisible();
  expect(await audio.evaluate((element) => element.paused)).toBe(true);
  await page.getByRole('button', { name: 'Zapnout zvuk' }).click();
  await page.getByRole('button', { name: 'Přehrát', exact: true }).click();
  await expect.poll(() => audio.evaluate((element) => element.currentTime)).toBeGreaterThan(0);
  const source = await audio.getAttribute('src');

  await page.getByRole('link', { name: 'Questy', exact: true }).click();
  await expect(page).toHaveURL(/\/quests$/);
  await expect(audio).toHaveAttribute('src', source!);
  await expect(page.getByRole('button', { name: 'Pozastavit' })).toBeVisible();
  await page.getByRole('button', { name: 'Dokončit quest', exact: true }).click();
  const reward = page.getByRole('complementary', { name: 'Herní odměna' });
  await expect(reward.getByText('Nová úroveň 2')).toBeVisible();
  await expect(reward.getByText('+300 XP')).toBeVisible();
  await expect(reward).toHaveCSS('animation-name', 'none');
  await reward.getByRole('button', { name: 'Přeskočit' }).click();
  await expect(reward).toHaveCount(0);

  await page.getByRole('button', { name: 'Další skladba' }).click();
  await page.locator('.audio-settings > summary').click();
  const settings = page.getByRole('contentinfo', { name: 'Ovládání zvuku' });
  await expect(settings.getByLabel('Playlist')).toHaveValue('sanctuary');
  const wave = Buffer.from(await synthesizeMusic(audioProfiles[0]).arrayBuffer());
  await settings.getByLabel(/Importovat vlastní/).setInputFiles({ name: 'Original-QA.wav', mimeType: 'audio/wav', buffer: wave });
  await expect(settings.getByRole('option', { name: 'Original-QA.wav' })).toHaveCount(1);
  await settings.getByLabel('Hudba', { exact: true }).fill('24');
  await settings.getByLabel('Režim soustředění').check();
  await expect.poll(() => audio.evaluate((element) => element.paused)).toBe(true);
  await expect(settings.getByRole('button', { name: 'Přehrát', exact: true })).toBeDisabled();
  await page.reload();
  await page.locator('.audio-settings > summary').click();
  await expect(settings.getByLabel('Režim soustředění')).toBeChecked();
  await expect(settings.getByLabel('Hudba', { exact: true })).toHaveValue('24');
  await expect(settings.getByRole('option', { name: 'Original-QA.wav' })).toHaveCount(1);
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
