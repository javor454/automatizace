import { test, expect } from '@playwright/test';

test('smlouva se stáhne se správným názvem', async ({ page }) => {
  await page.goto('/prihlaseni');
  await page.getByLabel('Uživatelské jméno').fill('poradce');
  await page.getByLabel('Heslo').fill('Barkleys123!');
  await page.getByRole('button', { name: 'Přihlásit se' }).click();
  await expect(page.getByText('Dobrý den, Petra')).toBeVisible();
  await page.goto('/objednavky?stav=completed');
  const odkaz = page.getByRole('link', { name: /OBJ-/ }).first();
  const cislo = await odkaz.textContent();
  await odkaz.click();
  const stazeni = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Stáhnout smlouvu' }).click();
  expect((await stazeni).suggestedFilename()).toBe(`smlouva-${cislo}.pdf`);
});
