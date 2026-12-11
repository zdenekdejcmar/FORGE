import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';
import { qaApiUrl } from '../scripts/qa-environment';

test('daily journey, real mission, private reflection and global navigation', async ({ page }) => {
  const email = `journey-${randomUUID()}@forge.test`;
  const password = 'TestPass123!';
  const reg = await page.request.post(`${qaApiUrl}/auth/register`, { data: { email, password } });
  expect(reg.status()).toBe(201);
  const session = await reg.json();
  const headers = { Authorization: `Bearer ${session.token}` };
  const post = (path: string, data: object) => page.request.post(qaApiUrl + path, { headers, data });
  expect((await post('/character', { name: 'Putující QA', archetype: 'Gnostik' })).ok()).toBeTruthy();
  expect((await post('/arenas', { name: 'Cesta dne', slug: 'cesta-dne' })).ok()).toBeTruthy();
  await page.goto('/login');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Heslo').fill(password);
  await page.getByRole('button', { name: 'Přihlásit se' }).click();
  await expect(page.getByRole('heading', { name: 'Putující QA' })).toBeVisible();
  const journey = page.getByRole('region', {name:'Dnešní cesta'});
  await journey.getByRole('link', {name:'Zahájit check-in'}).click();
  await page.getByRole('combobox', {name:'Spánek',exact:true}).selectOption('REST');
  await page.getByRole('button', {name:'Uložit check-in'}).click();
  await journey.getByRole('link', {name:'Vybrat hlavní misi'}).click();
  await page.getByRole('button', {name:'Nový quest'}).click();
  await page.getByLabel('Název', {exact:true}).fill('Připravit přehled dne');
  await page.getByRole('button', {name:'Vytvořit hlavní misi'}).click();
  await expect(page.getByRole('heading', {name:'Připravit přehled dne'})).toBeVisible();
  await expect(page).toHaveURL(/#featured-quest$/);
  await journey.getByRole('link', {name:'Přejít k misi'}).click();
  const missionHeading = page.getByRole('heading', {name:'Připravit přehled dne'});
  await expect(missionHeading).toBeFocused({timeout:2000});
  await expect(missionHeading).toBeInViewport();
  await expect(page.getByRole('combobox', {name:'Spánek',exact:true})).toHaveValue('REST');
  await page.getByRole('region', {name:'Připravit přehled dne'}).getByRole('button', {name:'Dokončit quest',exact:true}).click();
  await expect(page.getByText('Mise je dokončená.')).toBeVisible();
  await journey.getByRole('link', {name:'Napsat reflexi'}).click();
  await page.getByRole('textbox', {name:'Build',exact:true}).fill('Soukromá reflexe QA');
  await page.getByRole('button', {name:'Uložit deník'}).click();
  await expect(page.getByText('Deník uložen.')).toBeVisible();

  const nav = page.getByRole('navigation', {name:'Hlavní navigace'});
  for (const section of ['Questy','Arény','Postava','Výbava','Achievementy','Statistiky','Kronika','Integrace','Nastavení']) {
    await nav.getByRole('link', {name:section,exact:true}).click();
    await expect(nav.getByRole('link', {name:section,exact:true})).toHaveAttribute('aria-current','page');
    await nav.getByRole('link', {name:'Domů',exact:true}).click();
    await expect(page.getByRole('heading', {name:'Putující QA'})).toBeVisible();
  }
  await expect(journey.getByRole('link', {name:'Prohlédnout dnešní kroniku'})).toBeVisible();
  await page.reload();
  await expect(journey.getByRole('link', {name:'Prohlédnout dnešní kroniku'})).toBeVisible();
  await nav.getByRole('link', {name:'Integrace',exact:true}).click();
  await expect(page.getByRole('heading', {name:'Blizzard · Hearthstone'})).toBeVisible();
  await expect(page.getByRole('button', {name:'Připojit'})).toHaveCount(0);

  await page.setViewportSize({width:375,height:812});
  const mobile = page.getByRole('navigation', {name:'Mobilní navigace'});
  await mobile.getByRole('button', {name:'Další'}).click();
  const more = page.getByRole('dialog', {name:'Další sekce'});
  await more.getByRole('link', {name:'Postava',exact:true}).click();
  await expect(page.getByRole('heading', {name:'Postava',exact:true})).toBeVisible();
  await mobile.getByRole('link', {name:'Domů',exact:true}).click();
  await expect(page.getByRole('heading', {name:'Putující QA'})).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
});
