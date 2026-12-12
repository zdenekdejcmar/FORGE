import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { qaApiUrl } from '../scripts/qa-environment';

test('hero editor updates separate symbols and opens each integration guide', async ({ page }) => {
  const response = await page.request.post(qaApiUrl + '/auth/register', {
    data: { email: 'ascension-' + randomUUID() + '@forge.test', password: 'TestPass123!' },
  });
  expect(response.status()).toBe(201);
  const session = await response.json();
  expect((await page.request.post(qaApiUrl + '/character', { headers: { Authorization: 'Bearer ' + session.token },
    data: { name: 'Ascent QA', natalSymbol: 'Virgo' } })).status()).toBe(201);
  await page.addInitScript(({token,user}) => {
    localStorage.setItem('forge-token',token);
    localStorage.setItem('forge-user',JSON.stringify(user));
    localStorage.setItem('forge-guide:dismissed:' + user.id,'1');
  }, session);
  await page.goto('/');
  await page.getByRole('link', {name:'Editor postavy'}).click();
  await expect(page.getByLabel('Znamení narození')).toHaveValue('Virgo');
  await page.getByLabel('Sezónní symbol').fill('Sagittarius');
  await page.getByLabel('Řád nebo frakce').fill('QA Order');
  await page.getByRole('button', {name:'Uložit profil'}).click();
  await expect(page.getByText('Sezónní symbol · Sagittarius')).toBeVisible();
  await page.getByRole('button', {name:'Zahájit novou éru'}).click();
  await page.getByLabel('Název éry').fill('Shadow Arc QA');
  await page.getByLabel('Soukromá reflexe éry').fill('A private E2E reflection');
  await page.getByRole('button', {name:'Uložit éru'}).click();
  await expect(page.locator('#ery').getByText('Shadow Arc QA')).toBeVisible();
  await expect(page.getByText('A private E2E reflection')).toHaveCount(0);
  await page.getByRole('button', {name:'Odkrýt soukromé reflexe'}).click();
  await expect(page.getByText('A private E2E reflection')).toBeVisible();
  await page.reload();
  await expect(page.getByText('A private E2E reflection')).toHaveCount(0);
  await expect(page.getByText('Sezónní symbol · Sagittarius')).toBeVisible();
  await expect(page.getByText('Znamení narození · Virgo')).toBeVisible();
  await page.goto('/integrations');
  for (const name of ['Blizzard · Hearthstone', 'YouTube', 'YouTube CZ', 'Instagram', 'Discord · Asiru Army']) {
    const guide = page.locator('article').filter({ has: page.getByRole('heading', { name,exact:true }) });
    await guide.getByText('Průvodce nastavením', {exact:true}).click();
    await expect(guide.locator('details')).toHaveAttribute('open', '');
    await expect(guide.getByRole('link', {name:/portál/i})).toBeVisible();
    await expect(guide.locator('[data-state="NOT_CONFIGURED"]')).toBeVisible();
    if (name === 'Instagram' || name === 'Discord · Asiru Army') {
      await expect(guide.getByText(/^Krok [1-3]\./)).toHaveCount(3);
    }
  }
  await page.goto('/realms/rockstar');
  await page.getByRole('link',{name:'Průvodce · YouTube',exact:true}).click();
  await expect(page).toHaveURL(/\/integrations#youtube$/);
  await expect(page.locator('#youtube details')).toHaveAttribute('open', '');
});
