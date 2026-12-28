import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/prihlaseni');
  await page.getByLabel('Uživatelské jméno').fill('poradce');
  await page.getByLabel('Heslo').fill('Barkleys123!');
  await page.getByRole('button', { name: 'Přihlásit se' }).click();
  await expect(page.getByText('Dobrý den, Petra')).toBeVisible();
});

test('hledání najde klientku Dvořákovou', async ({ page }) => {
  await page.getByRole('link', { name: 'Klienti', exact: true }).click();
  await page.getByLabel('Hledat klienta').fill('Dvořáková');
  await page.getByRole('button', { name: 'Hledat' }).click();
  await expect(page.getByTestId('client-row')).toHaveCount(1);
  await expect(page.getByTestId('client-row').filter({ hasText: 'Dvořáková' })).toBeVisible();
});

test('z detailu klienta se dostanu na výběr produktu', async ({ page }) => {
  await page.goto('/klienti?q=Novák');
  await page.getByTestId('client-row').filter({ hasText: 'Jan' }).getByRole('link').click();
  await page.getByRole('link', { name: 'Nová objednávka' }).click();
  await page.getByRole('button', { name: 'Pokračovat' }).click();
  await expect(page.getByRole('heading', { name: 'Produkt', exact: true })).toBeVisible();
});
