import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';
import { qaApiUrl } from '../scripts/qa-environment';
import { seasonArtwork } from '../apps/web/src/features/hearthstone/season';

for (const viewport of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
  test(`Obsidian Dragon campaign and daily mission at ${viewport.width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize(viewport);
    await page.route(seasonArtwork.image, (route) => route.abort());
    const characterName = 'Astra';
    const questTitle = 'Dokončit zkušební úkol';

    await page.goto('/register');
    await page.getByLabel('E-mail').fill(`player-${randomUUID()}@forge.test`);
    await page.getByLabel('Heslo').fill('Password123!');
    await page.getByRole('button', { name: 'Vytvořit účet' }).click();
    await expect(page).toHaveURL(/\/onboarding$/);
    await page.getByLabel('Jméno').fill(characterName);
    await page.getByRole('button', { name: 'Vytvořit postavu' }).click();
    await page.getByLabel('První aréna').fill('Core Forge');
    await page.getByLabel('Název prvního questu').fill('Příprava zkušební mise');
    await page.getByRole('button', { name: 'Vytvořit první quest' }).click();
    await expect(page).toHaveURL(/\/$/);
    const hero = page.getByRole('region', { name: characterName });
    await expect(hero.getByText('0 XP', { exact: true })).toBeVisible();

    const token = await page.evaluate(() => localStorage.getItem('forge-token'));
    const headers = { Authorization: `Bearer ${token}` };
    const quests = await page.request.get(`${qaApiUrl}/quests`, { headers });
    expect(quests.ok()).toBeTruthy();
    const [existing] = await quests.json();
    const added = await page.request.post(`${qaApiUrl}/quests`, {
      headers, data: { arenaId: existing.arenaId, title: questTitle, type: 'DAILY', difficulty: 'NORMAL', xpReward: 50 },
    });
    expect(added.status()).toBe(201);
    const quest = await added.json();
    await page.reload();
    await expect(page.getByRole('region', { name: questTitle })).toBeVisible();

    await page.getByText('Nastavení kampaně', { exact: true }).click();
    await page.getByLabel('Název fáze').fill('Noční výprava');
    const start = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Prague', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    await page.getByLabel('Začátek fáze').fill(start);
    await page.getByRole('combobox', { name: 'Motiv', exact: true }).selectOption('classic');
    await page.getByLabel('Sezónní výzdoba Hearthstone').uncheck();
    await page.getByRole('button', { name: 'Uložit nastavení' }).click();
    await expect(page.getByText('Nastavení je uložené.')).toBeVisible();
    await page.reload();
    await expect(hero.getByText('Noční výprava')).toBeVisible();
    await expect(hero.getByText('Den 1 · Europe/Prague')).toBeVisible();
    await expect(page.locator('main[data-theme="classic"]')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Reign of the Black Empire' })).toHaveCount(0);
    await expect(hero.getByText('0 XP', { exact: true })).toBeVisible();

    await page.getByText('Nastavení kampaně', { exact: true }).click();
    await page.getByRole('combobox', { name: 'Motiv', exact: true }).selectOption('obsidian-dragon');
    await page.getByLabel('Sezónní výzdoba Hearthstone').check();
    await page.getByRole('button', { name: 'Uložit nastavení' }).click();
    await expect(page.getByRole('heading', { name: 'Reign of the Black Empire' })).toBeVisible();
    await expect(page.getByRole('link', { name: "Y'Shaarj, Titan Bane" })).toBeVisible();
    await expect(page.getByText('Záložní katalog Blizzardu')).toBeVisible();
    await expect(hero.getByText('0 XP', { exact: true })).toBeVisible();
    await page.getByText('Nastavení kampaně', { exact: true }).click();

    await page.getByRole('combobox', { name: 'Hlavní quest', exact: true }).selectOption(quest.id);
    await page.getByRole('combobox', { name: 'Vývoj FORGE', exact: true }).selectOption('PARTIAL');
    await page.getByRole('button', { name: 'Uložit check-in' }).click();
    await expect(page.getByText('Check-in je uložený.')).toBeVisible();

    await page.getByText('Zvolit překážku', { exact: true }).click();
    await page.getByLabel('Překážka', { exact: true }).fill('Přepínání při práci');
    await page.getByLabel('Konstruktivní akce').fill('Dokončit jednu rozpracovanou věc');
    await page.getByRole('button', { name: 'Uložit protivníka' }).click();
    await expect(page.getByText('Přepínání při práci', { exact: true })).toBeVisible();

    await page.reload();
    await expect(hero.getByText('0 XP', { exact: true })).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Hlavní quest', exact: true })).toHaveValue(quest.id);
    await expect(page.getByRole('combobox', { name: 'Vývoj FORGE', exact: true })).toHaveValue('PARTIAL');
    await expect(page.getByText('Dokončit jednu rozpracovanou věc', { exact: true })).toBeVisible();

    const featured = page.getByRole('region', { name: questTitle });
    await expect(featured.getByRole('button', { name: 'Dokončit quest', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    await expect(page.getByRole('img', { name: /ilustrace Blizzard Entertainment/ })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Reign of the Black Empire' })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('dashboard.png'), fullPage: true });

    await featured.getByRole('button', { name: 'Dokončit quest', exact: true }).click();
    await expect(featured.getByText('Mise je dokončená.')).toBeVisible();
    const retry = await page.request.post(`${qaApiUrl}/quests/${quest.id}/complete`, { headers });
    expect(retry.status()).toBe(409);
    await expect(hero.getByText('60 XP', { exact: true })).toBeVisible();
    await expect(page.getByText('0 / 1 HP', { exact: true })).toBeVisible();
    await page.reload();
    await expect(hero.getByText('60 XP', { exact: true })).toBeVisible();
    await expect(featured.getByText('Mise je dokončená.')).toBeVisible();
  });
}
