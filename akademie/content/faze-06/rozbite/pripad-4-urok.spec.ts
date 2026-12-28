import { test, expect } from '@playwright/test';

// Případ 4: Text vypadá úplně stejně, a přesto test padá. Proč?
test.beforeEach(async ({ page }) => {
  await page.request.post('/api/test/reset');
  await page.goto('/prihlaseni');
  await page.getByLabel('Uživatelské jméno').fill('poradce');
  await page.getByLabel('Heslo').fill('Barkleys123!');
  await page.getByRole('button', { name: 'Přihlásit se' }).click();
  await expect(page.getByText('Dobrý den, Petra')).toBeVisible();
});

test('úrok ze 100 000 Kč je 4 000 Kč', async ({ page }) => {
  await page.goto('/objednavky/nova?klient=1');
  await page.getByRole('button', { name: 'Pokračovat' }).click();
  await page.getByLabel('Spořicí účet').check();
  await page.getByLabel('Počáteční vklad (Kč)').fill('100000');
  const urok = await page.getByLabel('Očekávaný roční úrok').textContent();
  expect(urok).toBe('4 000 Kč');
});
