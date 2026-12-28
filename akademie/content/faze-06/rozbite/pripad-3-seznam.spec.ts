import { test, expect } from '@playwright/test';

// Případ 3: Na mém počítači to šlo! Seznam klientů je ale prázdný. Proč?
test.beforeEach(async ({ page }) => {
  await page.request.post('/api/test/reset');
  await page.goto('/prihlaseni');
  await page.getByLabel('Uživatelské jméno').fill('poradce');
  await page.getByLabel('Heslo').fill('Barkleys123!');
  await page.getByRole('button', { name: 'Přihlásit se' }).click();
  await expect(page.getByText('Dobrý den, Petra')).toBeVisible();
});

test('první stránka seznamu má 10 klientů', async ({ page }) => {
  await page.goto('/klienti');
  await page.waitForTimeout(200);
  const pocet = await page.getByTestId('client-row').count();
  expect(pocet).toBe(10);
});
