import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { qaApiUrl } from '../scripts/qa-environment';

test.use({ timezoneId: 'Europe/Prague' });

test('Warrior records and Mystic privacy survive navigation and reload', async ({ page }, testInfo) => {
  const signup = await page.request.post(`${qaApiUrl}/auth/register`, {
    data: { email: `living-${randomUUID()}@forge.test`, password: 'TestPass123!' },
  });
  expect(signup.status()).toBe(201);
  const session = await signup.json();
  const headers = { Authorization: `Bearer ${session.token}` };
  expect((await page.request.post(`${qaApiUrl}/character`, { headers, data: { name: 'QA Warrior' } })).status()).toBe(201);
  for (const [lift, grams] of [['bench', 75000], ['squat', 100000], ['deadlift', 150000]]) {
    const saved = await page.request.post(`${qaApiUrl}/warrior/performances`, {
      headers, data: { id: randomUUID(), lift, grams, performedOn: '2025-01-01' },
    });
    expect(saved.ok()).toBeTruthy();
  }
  await page.addInitScript(({ token, user }) => {
    localStorage.setItem('forge-token', token);
    localStorage.setItem('forge-user', JSON.stringify(user));
  }, session);

  const privateRequests: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith('/private/') && path !== '/private/hunt/morning-summary') privateRequests.push(path);
  });
  await page.goto('/');
  await expect(page.getByRole('link', { name: /Powerlifting total 325 kg/ })).toBeVisible();
  expect(privateRequests).toHaveLength(0);
  await expect(page.getByText('Osobní závazek', { exact:true })).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('dashboard-records.png'), fullPage: true });
  await page.getByRole('button', { name: 'Odkrýt' }).click();
  await page.getByLabel(/Datum a čas začátku/).fill('2025-01-01T10:00');
  await page.getByRole('button', { name: 'Uložit začátek' }).click();
  await expect(page.getByRole('button', { name: 'Resetovat období' })).toBeVisible();
  await page.getByRole('button', { name: 'Upravit začátek' }).click();
  await expect(page.getByLabel(/Datum a čas začátku/)).toHaveValue(/^2025-01-01T10:00/);
  await page.getByLabel(/Datum a čas začátku/).fill('2025-01-02T10:00');
  const updated = page.waitForResponse((response) => response.url().endsWith('/private/mystic/tracker/start') && response.ok());
  await page.getByRole('button', { name: 'Uložit začátek' }).click();
  const tracker = await (await updated).json();
  expect(tracker.active).toMatchObject({ startedAt:'2025-01-02T09:00:00.000Z', timeZone:'Europe/Prague' });
  const minutes = Math.floor((Date.parse(tracker.serverTime) - Date.parse(tracker.active.startedAt)) / 60000);
  await expect(page.getByText(`${Math.floor(minutes / 1440)} d · ${Math.floor(minutes / 60) % 24} h · ${minutes % 60} min`, {exact:true})).toBeVisible();
  await page.getByText('Milníky', { exact: true }).click();
  await expect(page.getByText('The Initiate', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Resetovat období' }).click();
  await page.getByRole('button', { name: 'Potvrdit reset' }).click();
  await expect(page.getByRole('button', { name: 'Potvrdit reset' })).toHaveCount(0);
  expect((await (await page.request.get(qaApiUrl + '/progress/character', { headers })).json()).totalXp).toBe(0);
  await expect(page.getByText('The Initiate', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Skrýt' }).click();

  await page.getByRole('link', { name: /Bench press 75 kg/ }).click();
  await page.getByLabel('Váha v kg').fill('80');
  await page.getByLabel('Datum výkonu').fill('2025-02-01');
  await page.getByRole('button', { name: 'Uložit výkon' }).click();
  await expect(page.getByText('Nový rekord · Získán achievement')).toBeVisible();
  await expect(page.getByRole('link', { name: /Powerlifting total 330 kg/ })).toBeVisible();
  await expect(page.getByRole('main')).toHaveCSS('display', 'grid');
  await page.screenshot({ path: testInfo.outputPath('warrior.png'), fullPage: true });

  await page.getByRole('navigation', { name: 'Hlavní navigace' }).getByRole('link', { name: 'Kronika', exact: true }).click();
  await expect(page.getByRole('link', { name: /Nový rekord · Bench press · 80 kg/ })).toBeVisible();
  await page.getByRole('navigation', { name: 'Hlavní navigace' }).getByRole('link', { name: 'Domů', exact: true }).click();
  await page.reload();
  await expect(page.getByRole('link', { name: /Powerlifting total 330 kg/ })).toBeVisible();
  await expect(page.getByText('Osobní závazek', { exact:true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Odkrýt' }).click();
  await page.getByText('Historie období', { exact: true }).click();
  await expect(page.locator('.mystic-tracker .living-list li')).toHaveCount(1);
  await page.getByRole('link', { name: /Rockstar ASIRU/ }).click();
  await page.getByLabel('Typ záznamu').selectOption('analytics');
  await page.getByLabel('Název videa').fill('QA video');
  await page.getByLabel('Zhlédnutí', { exact: true }).fill('120');
  await page.getByRole('button', { name: 'Uložit záznam' }).click();
  await expect(page.getByText('Záznam uložen.')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Video', exact: true })).toHaveValue('QA video');
  await expect(page.getByRole('figure').getByText('120', { exact: true })).toBeVisible();
});
