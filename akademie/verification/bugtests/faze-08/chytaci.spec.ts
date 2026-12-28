import { test, expect } from '@playwright/test';
import { login, klient, kPodpisu } from '../helpers';

test.beforeEach(async ({ page }) => {
  await page.request.post('/api/test/reset');
});

test('poradce nesmí schvalovat', async ({ page }) => {
  await login(page, 'poradce', 'Petra');
  await page.goto('/schvalovani');
  await expect(page.getByRole('heading', { name: 'Přístup odepřen' })).toBeVisible();
});

test('manažer neschválí vlastní objednávku', async ({ page }) => {
  await login(page, 'manazer', 'Marie');
  await page.goto('/schvalovani');
  await expect(page.getByRole('row').filter({ hasText: 'Eva Procházková' }).getByRole('button', { name: 'Schválit' })).toHaveCount(0);
});

test('klient z Brna je pro Prahu zamčený', async ({ page }) => {
  await login(page, 'poradce', 'Petra');
  await page.goto('/klienti/28');
  await expect(page.getByRole('heading', { name: 'Přístup odepřen' })).toBeVisible();
});

test('prázdný podpis nejde potvrdit', async ({ page }) => {
  await login(page, 'poradce', 'Petra');
  await kPodpisu(page);
  const tablet = page.frameLocator('iframe[title="Podpisový tablet"]');
  await tablet.getByRole('button', { name: 'Připojit tablet' }).click();
  await tablet.getByRole('button', { name: 'Potvrdit podpis' }).click();
  await expect(tablet.getByText('Podpis je příliš krátký. Podepište se prosím znovu.')).toBeVisible();
});

test('nedostupný tablet ukáže hlášku', async ({ page }) => {
  await page.route('**/api/tablet/status', (route) => route.fulfill({ json: { online: false } }));
  await login(page, 'poradce', 'Petra');
  await kPodpisu(page);
  const tablet = page.frameLocator('iframe[title="Podpisový tablet"]');
  await tablet.getByRole('button', { name: 'Připojit tablet' }).click();
  await expect(tablet.getByText('Tablet není dostupný.')).toBeVisible();
});

test('název stažené smlouvy', async ({ page }) => {
  await login(page, 'poradce', 'Petra');
  await page.goto('/objednavky?stav=completed');
  const odkaz = page.getByRole('link', { name: /OBJ-/ }).first();
  const cislo = await odkaz.textContent();
  await odkaz.click();
  const stazeni = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Stáhnout smlouvu' }).click();
  expect((await stazeni).suggestedFilename()).toBe(`smlouva-${cislo}.pdf`);
});

test('API neprozradí hash hesla', async ({ page }) => {
  await login(page, 'poradce', 'Petra');
  const body = await (await page.request.get('/api/orders/1')).json();
  expect(body.order.createdBy).not.toHaveProperty('passwordHash');
});

test('přehled vypadá jako dřív', async ({ page }) => {
  await login(page, 'poradce', 'Petra');
  await expect(page.getByRole('link', { name: 'Nový klient' })).toHaveCSS('background-color', 'rgb(201, 162, 39)');
});

void klient; void kPodpisu; void expect;
