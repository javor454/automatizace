import { test, expect } from '@playwright/test';

// Případ 5: Playwright neví, na které tlačítko kliknout. Proč?
test.beforeEach(async ({ page }) => {
  await page.request.post('/api/test/reset');
  await page.goto('/prihlaseni');
  await page.getByLabel('Uživatelské jméno').fill('manazer');
  await page.getByLabel('Heslo').fill('Barkleys123!');
  await page.getByRole('button', { name: 'Přihlásit se' }).click();
  await expect(page.getByText('Dobrý den, Marie')).toBeVisible();
});

test('manažerka schválí objednávku Petra Černého', async ({ page }) => {
  await page.goto('/schvalovani');
  await page.getByRole('row').filter({ hasText: 'Petr Černý' }).getByRole('button', { name: 'Schválit' }).click();
  await expect(page.getByRole('status')).toContainText('byla schválena');
  await expect(page.getByRole('row').filter({ hasText: 'Petr Černý' })).toHaveCount(0);
});
