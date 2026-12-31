import { test, expect } from '@playwright/test';

test('přehled vypadá jako dřív', { tag: '@vizual' }, async ({ page }) => {
  await page.request.post('/api/test/reset');
  await page.goto('/prihlaseni');
  await page.getByLabel('Uživatelské jméno').fill('poradce');
  await page.getByLabel('Heslo').fill('Barkleys123!');
  await page.getByRole('button', { name: 'Přihlásit se' }).click();
  await expect(page.getByText('Dobrý den, Petra')).toBeVisible();
  await expect(page.getByTestId('dashboard-tile-my-clients')).toBeVisible();
  // Date and the monthly counter change from day to day, so they are masked.
  await expect(page).toHaveScreenshot('prehled.png', { mask: [page.getByText(/Dnes je/), page.getByTestId('dashboard-tile-completed-month')] });
});
