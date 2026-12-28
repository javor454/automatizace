import { test, expect } from '@playwright/test';

// Negativní řešení: funguje, ale bez uloženého přihlášení.
test('poradce nesmí na schvalování', async ({ page }) => {
  await page.goto('/prihlaseni');
  await page.getByLabel('Uživatelské jméno').fill('poradce');
  await page.getByLabel('Heslo').fill('Barkleys123!');
  await page.getByRole('button', { name: 'Přihlásit se' }).click();
  await expect(page.getByText('Dobrý den, Petra')).toBeVisible();
  await page.goto('/schvalovani');
  await expect(page.getByRole('heading', { name: 'Přístup odepřen' })).toBeVisible();
});
