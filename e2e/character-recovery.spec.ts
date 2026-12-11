import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { qaApiUrl } from '../scripts/qa-environment';

const password = 'Synthetic!Password123';
const characterUrl = `${qaApiUrl}/character`;

async function createAccount(page: Page, name?: string) {
  const email = `qa-${randomUUID()}@forge.test`;
  const registered = await page.request.post(`${qaApiUrl}/auth/register`, { data: { email, password } });
  expect(registered.status()).toBe(201);
  const credentials = await registered.json();
  if (name) {
    const headers = { Authorization: `Bearer ${credentials.token}` };
    const made = await page.request.post(characterUrl, { headers, data: { name } });
    expect(made.status()).toBe(201);
    const settings = await page.request.get(`${qaApiUrl}/me/life-phase`, { headers });
    const data = await settings.json();
    const saved = await page.request.put(`${qaApiUrl}/me/life-phase`, {
      headers,
      data: { ...data, phase: { name: 'Fáze QA prvního účtu', startsOn: '2026-01-01', checkpointOn: null } },
    });
    expect(saved.status()).toBe(200);
  }
  return email;
}

async function signIn(page: Page, email: string) {
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Heslo').fill(password);
  await page.getByRole('button', { name: 'Přihlásit se', exact: true }).click();
}

test('character errors recover on the same account and a new session starts with its own data', async ({ page }) => {
  const first = await createAccount(page, 'První QA postava');
  const second = await createAccount(page);

  await page.goto('/login');
  await page.route(characterUrl, (route) => route.abort('connectionrefused'));
  await signIn(page, first);
  await expect(page.getByText('K API FORGE se nepodařilo připojit.')).toBeVisible();

  await page.unroute(characterUrl);
  await page.route(characterUrl, (route) => route.fulfill({ status: 500, json: { error: { code: 'INTERNAL_ERROR' } } }));
  await page.getByRole('button', { name: 'Načíst znovu' }).click();
  await expect(page.getByText('Server FORGE teď nemůže načíst údaje postavy.')).toBeVisible();
  expect(await page.evaluate(() => Boolean(localStorage.getItem('forge-token')))).toBe(true);
  await page.unroute(characterUrl);

  await page.getByRole('button', { name: 'Načíst znovu' }).click();
  const hero = page.getByRole('heading', { name: 'První QA postava' });
  await expect(hero).toBeVisible();
  await expect(page.getByText('Fáze QA prvního účtu')).toBeVisible();
  await expect(page.getByText('Záložní katalog Blizzardu')).toBeVisible();

  await page.route(characterUrl, (route) => route.fulfill({ status: 503, json: { error: { code: 'UNAVAILABLE' } } }));
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
  await expect(page.getByText('Obnovení se nepodařilo. Zobrazuji poslední načtené údaje.')).toBeVisible();
  await expect(hero).toBeVisible();
  await page.unroute(characterUrl);

  await page.route(characterUrl, (route) => route.fulfill({ status: 401, json: { error: { code: 'UNAUTHORIZED' } } }));
  await page.getByRole('button', { name: 'Načíst znovu' }).click();
  await expect(page.getByText('Relace FORGE vypršela nebo ji server nepřijal.')).toBeVisible();
  await expect(hero).toHaveCount(0);
  await page.getByRole('button', { name: 'Přihlásit se znovu' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.unroute(characterUrl);

  await signIn(page, second);
  await expect(page.getByRole('link', { name: 'Vytvořit postavu' })).toBeVisible();
  await expect(hero).toHaveCount(0);
  await expect(page.getByText('Fáze QA prvního účtu')).toHaveCount(0);
});
