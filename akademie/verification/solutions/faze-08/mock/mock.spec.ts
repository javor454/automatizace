import { test, expect } from '@playwright/test';

test('nedostupný tablet ukáže hlášku', async ({ page }) => {
  await page.route('**/api/tablet/status', (route) => route.fulfill({ json: { online: false } }));
  await page.goto('/prihlaseni');
  await page.getByLabel('Uživatelské jméno').fill('poradce');
  await page.getByLabel('Heslo').fill('Barkleys123!');
  await page.getByRole('button', { name: 'Přihlásit se' }).click();
  await expect(page.getByText('Dobrý den, Petra')).toBeVisible();
  await page.goto('/objednavky/nova?klient=1');
  await page.getByRole('button', { name: 'Pokračovat' }).click();
  await page.getByLabel('Spořicí účet').check();
  await page.getByLabel('Počáteční vklad (Kč)').fill('5000');
  await page.getByRole('button', { name: 'Pokračovat' }).click();
  await page.getByLabel('Klient souhlasí s obchodními podmínkami').check();
  await page.getByRole('button', { name: 'Pokračovat' }).click();
  const tablet = page.frameLocator('iframe[title="Podpisový tablet"]');
  await tablet.getByRole('button', { name: 'Připojit tablet' }).click();
  await expect(tablet.getByText('Tablet není dostupný.')).toBeVisible();
  await expect(tablet.getByRole('button', { name: 'Zkusit znovu' })).toBeVisible();
});
