import { test, expect } from '@playwright/test';

// Tenhle test vygenerovala AI. Vypadá dobře, ale má tři chyby. Najdeš je?
test('poradce přidá poznámku ke klientovi', async ({ page }) => {
  await page.goto('/prihlaseni');
  await page.getByLabel('Uživatelské jméno').fill('poradce');
  await page.getByLabel('Heslo').fill('Barkleys123!');
  await page.getByRole('button', { name: 'Přihlásit se' }).click();
  await page.goto('/klienti/1');
  await page.locator('#tab-poznamky').click();
  await page.getByLabel('Nová poznámka').fill('Klient preferuje komunikaci e-mailem.');
  await page.getByRole('button', { name: 'Přidat poznámku' }).click();
  await page.waitForTimeout(2000);
});

void expect;
