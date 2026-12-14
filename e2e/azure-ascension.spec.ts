import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { qaApiUrl } from '../scripts/qa-environment';
import { seasonArtwork } from '../apps/web/src/features/hearthstone/season';

for (const width of [1440, 375]) {
  test(`Azure and private Treasury at ${width}px`, async ({ page, request }, testInfo) => {
    test.setTimeout(120_000);
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    await page.setViewportSize({ width, height: 900 });
    await page.clock.setFixedTime(new Date('2026-12-14T20:00:00Z'));
    await page.route(seasonArtwork.image, (route) => route.abort());
    const account = { email: `azure-${randomUUID()}@forge.test`, password: 'Password123!' };
    const register = await request.post(`${qaApiUrl}/auth/register`, { data: account });
    expect(register.status()).toBe(201);
    const headers = { Authorization: `Bearer ${(await register.json()).token}` };
    async function post(url: string, data: object, status = 201) {
      const response = await request.post(qaApiUrl + url, { headers, data });
      expect(response.status()).toBe(status);
      return response.json();
    }

    await post('/character', { name: 'Astra QA' });
    const arena = await post('/arenas', { name: 'Training hall', slug: 'training-hall' });
    const quest = await post('/quests', { arenaId: arena.id, title: 'Mise v Azure', type: 'DAILY', difficulty: 'NORMAL', xpReward: 35 });
    await post('/daily/checkin', { questId: quest.id });
    const era = await request.put(`${qaApiUrl}/character/eras/`, {
      headers, data: { activeId: null, mode: 'start', name: 'Obsidian Dragon', startsOn: '2025-01-01', motto: null },
    });
    expect(era.status()).toBe(200);
    for (const [lift, grams] of [['bench', 60000], ['squat', 80000], ['deadlift', 110000]]) {
      await post('/warrior/baseline', { lift, grams }, 200);
    }

    await page.goto('/login');
    await page.getByLabel('E-mail').fill(account.email);
    await page.getByLabel('Heslo').fill(account.password);
    await page.getByRole('button', { name: 'Přihlásit se' }).click();
    await expect(page.getByRole('heading', { name: 'Astra QA' })).toBeVisible();
    await page.getByText('Přejít do Azure Dragon', { exact: true }).click();
    await page.getByRole('button', { name: 'Potvrdit přechod do Azure Dragon' }).click();
    const dashboard = page.locator('main[data-theme="azure-dragon"]');
    await expect(dashboard.getByText('Azure Dragon · Den 01 · Europe/Prague')).toBeVisible();
    await expect(dashboard.getByRole('heading', { name: 'Obsidian Legacy' })).toBeVisible();
    await expect(dashboard.getByText('250 kg', { exact: true })).toBeVisible();
    await expect(dashboard.getByText('Čas závazku je skrytý')).toBeVisible();
    const openAzureQuest = dashboard.getByRole('link', { name: 'Dnešní cesta' });
    await openAzureQuest.focus();
    await expect(openAzureQuest).toBeFocused();
    const mission = page.getByRole('region', { name: 'Mise v Azure' });
    await mission.getByRole('button', { name: 'Dokončit quest', exact: true }).click();
    await expect(mission.getByText('Mise je dokončená.')).toBeVisible();
    await page.reload();
    await expect(dashboard.getByText('35 XP', { exact: true }).first()).toBeVisible();
    await expect(dashboard.getByText('Azure Dragon · Den 01 · Europe/Prague')).toBeVisible();
    const audio = page.getByLabel('Ovládání zvuku');
    await audio.getByRole('button', { name: 'Zapnout zvuk' }).click();
    await expect(audio.getByRole('button', { name: 'Ztlumit' })).toBeVisible();
    await audio.getByRole('button', { name: 'Ztlumit' }).click();
    if (width < 400) {
      await page.getByRole('navigation', { name: 'Mobilní navigace' }).getByRole('button', { name: 'Další' }).click();
      const drawer = page.getByRole('dialog', { name: 'Další sekce' });
      await expect(drawer.getByRole('link', { name: 'Domů' })).toBeVisible();
      await page.keyboard.press('Escape');
    } else {
      const dailyBounds = await dashboard.locator('.day-column').boundingBox();
      const sideBounds = await dashboard.locator('.side-column').boundingBox();
      expect(dailyBounds!.width).toBeGreaterThan(sideBounds!.width);
      expect(Math.abs(dailyBounds!.y - sideBounds!.y)).toBeLessThan(2);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.screenshot({ path: testInfo.outputPath('azure-dashboard.png') });

    await dashboard.getByRole('link', { name: 'Sovereign Treasury' }).click();
    await expect(page.getByRole('heading', { name: 'Sovereign Treasury' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Evidovaný odhad zůstatku' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Otevřít finanční deník' }).click();
    await expect(page.getByText('Zůstatek zatím neznám', { exact: false })).toBeVisible();
    const form = page.getByRole('region', { name: 'Přidat finanční záznam' });
    await form.getByLabel('Název').fill('QA základ');
    await form.getByLabel('Datum uzávěrky').fill('2025-03-01');
    await form.getByLabel('Částka v Kč').fill('250,70');
    await form.getByLabel('Částku jsem ověřil/a').check();
    await form.getByRole('button', { name: 'Uložit finanční záznam' }).click();
    const estimate = page.getByRole('region', { name: 'Evidovaný odhad zůstatku' });
    await expect(estimate.getByText('250,70 Kč')).toBeVisible();
    await form.getByLabel('Typ záznamu').selectOption('expense');
    await form.getByLabel('Název').fill('QA výdaj');
    await form.getByLabel('Datum záznamu').fill('2025-03-02');
    await form.getByLabel('Částka v Kč').fill('1,21');
    await form.getByRole('button', { name: 'Uložit finanční záznam' }).click();
    await expect(estimate.getByText('249,49 Kč')).toBeVisible();
    await page.reload();
    await expect(page.getByText('QA výdaj')).toHaveCount(0);
    await page.getByRole('button', { name: 'Otevřít finanční deník' }).click();
    await expect(estimate.getByText('249,49 Kč')).toBeVisible();
    const line = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'QA výdaj' }) });
    await line.getByRole('button', { name: 'Upravit finanční záznam' }).click();
    await page.getByLabel('Částka v Kč').fill('1,20');
    await page.getByRole('button', { name: 'Uložit finanční záznam' }).click();
    await expect(estimate.getByText('249,50 Kč')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await estimate.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.screenshot({ path: testInfo.outputPath('azure-treasury.png') });
    const remove = line.getByRole('button', { name: 'Smazat', exact: true });
    await remove.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await remove.click();
    await line.getByRole('button', { name: 'Potvrdit smazání' }).click();
    await expect(estimate.getByText('250,70 Kč')).toBeVisible();
    await expect(line).toHaveCount(0);
    await page.getByRole('button', { name: 'Skrýt soukromý deník' }).click();
    await expect(estimate).toHaveCount(0);
    await page.goto('/settings');
    await page.getByRole('button', { name: 'Odhlásit se' }).click();
    const visitor = { email: `azure-visitor-${randomUUID()}@forge.test`, password: 'Password123!' };
    const visitorRegistration = await request.post(`${qaApiUrl}/auth/register`, { data: visitor });
    expect(visitorRegistration.status()).toBe(201);
    const visitorHeaders = { Authorization: `Bearer ${(await visitorRegistration.json()).token}` };
    expect((await request.post(`${qaApiUrl}/character`, { headers: visitorHeaders, data: { name: 'Visitor QA' } })).status()).toBe(201);
    await page.getByLabel('E-mail').fill(visitor.email);
    await page.getByLabel('Heslo').fill(visitor.password);
    await page.getByRole('button', { name: 'Přihlásit se' }).click();
    await expect(page.getByRole('heading', { name: 'Visitor QA' })).toBeVisible();
    await page.goto('/realms/sovereign');
    await page.getByRole('button', { name: 'Otevřít finanční deník' }).click();
    await expect(estimate.getByText('Zůstatek zatím neznám', { exact: false })).toBeVisible();
    await expect(page.getByText('QA základ')).toHaveCount(0);
    expect(pageErrors).toEqual([]);
  });
}
