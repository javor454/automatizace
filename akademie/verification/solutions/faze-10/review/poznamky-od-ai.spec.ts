import { test, expect } from '@playwright/test';

test('poradce přidá poznámku ke klientovi', async ({ page }) => {
  await page.goto('/prihlaseni');
  await page.getByLabel('Uživatelské jméno').fill('poradce');
  await page.getByLabel('Heslo').fill('Barkleys123!');
  await page.getByRole('button', { name: 'Přihlásit se' }).click();
  await expect(page.getByText('Dobrý den, Petra')).toBeVisible();
  await page.goto('/klienti/1');
  await page.getByRole('tab', { name: 'Poznámky' }).click();
  await page.getByLabel('Nová poznámka').fill('Klient preferuje komunikaci e-mailem.');
  await page.getByRole('button', { name: 'Přidat poznámku' }).click();
  await expect(page.getByRole('list', { name: 'Poznámky' })).toContainText('Klient preferuje komunikaci e-mailem.');
});
