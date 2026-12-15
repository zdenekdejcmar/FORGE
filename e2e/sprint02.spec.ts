import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';

test('a new account starts with its own attributes and daily progress', async ({ page }) => {
  await page.goto('/?autoCreateCharacter=1');
  await page.getByRole('link', { name: 'Vytvořit účet', exact: true }).click();
  await page.locator('input[name=email]').fill(`e2e+${randomUUID()}@example.local`);
  await page.locator('input[name=password]').fill('E2ePass123!');
  const currentRebirth = page.waitForResponse((response) =>
    new URL(response.url()).pathname === '/rebirths/current' && response.ok());
  await page.locator('button[type=submit]').click();

  expect(await (await currentRebirth).json()).toBeNull();
  await expect(page.getByText(/Zrození · .*Virgo/)).toHaveCount(0);
  await page.getByText('Atributy a arény', { exact: true }).click();
  await expect(page.locator('.attribute-card').first()).toBeVisible();
  await page.getByText('Zvolit překážku', { exact: true }).click();
  await page.getByLabel('Překážka', { exact: true }).fill('Přerušení při čtení');
  await page.getByLabel('Konstruktivní akce').fill('Přečíst jednu kapitolu');
  await page.getByRole('button', { name: 'Uložit protivníka' }).click();
  await expect(page.getByText('Přerušení při čtení', { exact: true })).toBeVisible();

  for (const label of ['Vývoj FORGE', 'Síla a pohyb', 'Spánek']) {
    await page.getByRole('combobox', { name: label, exact: true }).selectOption('DONE');
  }
  await page.getByRole('button', { name: 'Uložit check-in' }).click();
  await expect(page.getByText('Check-in je uložený.')).toBeVisible();
  await expect(page.getByText(/Hotovo 3 .*Momentum/)).toBeVisible();

  await page.getByRole('button', { name: 'Akce hotová' }).click();
  await expect(page.getByText('Překážka překonána.')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Vývoj FORGE', exact: true })).toHaveValue('DONE');
  await expect(page.getByText('Překážka překonána.')).toBeVisible();
});
