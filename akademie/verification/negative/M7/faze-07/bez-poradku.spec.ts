import { test, expect } from '@playwright/test';

// Negativní řešení: testy procházejí, ale bez Page Objectů, describe a parametrizace.
for (let i = 0; i < 6; i++) {
  test(`přihlášení ${i}`, async ({ page }) => {
    await page.goto('/prihlaseni');
    await page.getByLabel('Uživatelské jméno').fill('poradce');
    await page.getByLabel('Heslo').fill('Barkleys123!');
    await page.getByRole('button', { name: 'Přihlásit se' }).click();
    await expect(page.getByText('Dobrý den, Petra')).toBeVisible();
  });
}
