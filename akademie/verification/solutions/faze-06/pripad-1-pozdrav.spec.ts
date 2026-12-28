import { test, expect } from '@playwright/test';

// Případ 1: Test se nedokáže přihlásit. Proč?
test.beforeEach(async ({ page }) => {
  await page.request.post('/api/test/reset');
});

test('poradce vidí po přihlášení pozdrav', async ({ page }) => {
  await page.goto('/prihlaseni');
  await page.getByLabel('Uživatelské jméno').fill('poradce');
  await page.getByLabel('Heslo').fill('Barkleys123!');
  await page.getByRole('button', { name: 'Přihlásit se' }).click();
  await expect(page.getByText('Dobrý den, Petra')).toBeVisible();
});
