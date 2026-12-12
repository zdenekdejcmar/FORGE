import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import { qaApiUrl } from '../scripts/qa-environment';

test('chronicle, Ctrl+K, Privacy Mode and manual export', async ({ page }, testInfo) => {
  const signup = await page.request.post(`${qaApiUrl}/auth/register`, {
    data: { email: `chronicle-${randomUUID()}@forge.test`, password: 'TestPass123!' },
  });
  expect(signup.status()).toBe(201);
  const session = await signup.json();
  const headers = { Authorization: `Bearer ${session.token}` };
  expect((await page.request.post(`${qaApiUrl}/character`, { headers, data: { name: 'Chronicle QA' } })).status()).toBe(201);
  const startsOn = new Intl.DateTimeFormat('sv-SE', { timeZone:'Europe/Prague', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
  const era = await page.request.put(`${qaApiUrl}/character/eras`, { headers, data: {
    activeId:null, mode:'start', name:'Éra kroniky QA', startsOn, motto:null, reflection:'Soukromá reflexe éry QA',
  } });
  expect(era.ok()).toBeTruthy();
  const {id:eraId} = await era.json();
  const arena = await page.request.post(`${qaApiUrl}/arenas`, { headers, data: { name: 'Bookkeeping', slug: 'bookkeeping' } });
  const quest = await page.request.post(`${qaApiUrl}/quests`, {
    headers, data: { arenaId: (await arena.json()).id, title: 'Verify the ledger', type: 'DAILY', difficulty: 'NORMAL', xpReward: 100 },
  });
  const questId = (await quest.json()).id;
  expect((await page.request.post(`${qaApiUrl}/quests/${questId}/complete`, { headers })).ok()).toBeTruthy();
  expect((await page.request.put(`${qaApiUrl}/journal/2025-01-01`, { headers, data: { built: 'Private journal fixture' } })).ok()).toBeTruthy();
  await page.addInitScript(({ token, user }) => {
    localStorage.setItem('forge-token', token);
    localStorage.setItem('forge-user', JSON.stringify(user));
  }, session);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Chronicle QA' })).toBeVisible();
  await page.keyboard.press('Control+k');
  const dialog = page.getByRole('dialog', { name: 'Hledat ve FORGE' });
  await expect(dialog.getByRole('textbox')).toBeFocused();
  await dialog.getByRole('textbox').fill('Verify the ledger');
  await dialog.getByRole('button', { name: 'Quest · Verify the ledger' }).click();
  await expect(page).toHaveURL(new RegExp(`/quests\\?focus=${questId}$`));
  await expect(page.locator(`#quest-${questId}`)).toBeFocused();

  await page.goto('/journal');
  await expect(page.getByRole('link', { name: 'Verify the ledger' })).toBeVisible();
  await page.getByRole('combobox',{name:'Éra',exact:true}).selectOption(eraId);
  await expect(page.getByRole('link',{name:'Začátek éry · Éra kroniky QA'})).toBeVisible();
  await expect(page.getByText('Soukromá reflexe éry QA')).toHaveCount(0);
  const unknownEra = await page.request.get(`${qaApiUrl}/chronicle?eraId=${randomUUID()}`, {headers});
  expect((await unknownEra.json()).events).toEqual([]);
  await page.getByLabel('Kategorie').selectOption('xp');
  await expect(page.getByText('+100 XP', { exact: true })).toBeVisible();
  await expect(page.getByText('Private journal fixture')).toHaveCount(0);
  await page.getByRole('button', { name: 'Otevřít soukromý deník' }).click();
  await page.getByLabel('Datum deníku').fill('2025-01-01');
  await expect(page.getByRole('textbox', { name: 'Build', exact: true })).toHaveValue('Private journal fixture');
  const privacy = page.getByRole('button', { name: 'Režim soukromí' });
  await privacy.click();
  await expect(privacy).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('textbox', { name: 'Build', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Úplný soukromý export/ })).toBeDisabled();
  await page.reload();
  await expect(privacy).toHaveAttribute('aria-pressed', 'true');

  const [exported] = await Promise.all([
    page.waitForEvent('download'), page.getByRole('button', { name: 'Týdenní Markdown pro AI' }).click(),
  ]);
  const body = await readFile((await exported.path())!, 'utf8');
  expect(body).toContain('XP 100');
  expect(body).not.toContain('Verify the ledger');
  expect(body).not.toContain('Private journal fixture');
  await expect(page.getByRole('main')).toHaveCSS('display', 'grid');
  await page.screenshot({ path: testInfo.outputPath('chronicle.png'), fullPage: true });
  await page.setViewportSize({ width: 375, height: 812 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.screenshot({ path: testInfo.outputPath('chronicle-mobile.png'), fullPage: true });
});
