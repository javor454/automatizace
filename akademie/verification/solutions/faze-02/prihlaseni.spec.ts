import { test, expect } from '@playwright/test';

test('poradce se přihlásí', async ({ page }) => {
  await page.goto('/prihlaseni');
  await page.getByLabel('Uživatelské jméno').fill('poradce');
  await page.getByLabel('Heslo').fill('Barkleys123!');
  await page.getByRole('button', { name: 'Přihlásit se' }).click();
  await expect(page.getByText('Dobrý den, Petra')).toBeVisible();
});
