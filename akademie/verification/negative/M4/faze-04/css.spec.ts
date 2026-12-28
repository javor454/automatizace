import { test, expect } from '@playwright/test';

test('hledání přes CSS selektor', async ({ page }) => {
  await page.goto('/prihlaseni');
  await page.getByLabel('Uživatelské jméno').fill('poradce');
  await page.getByLabel('Heslo').fill('Barkleys123!');
  await page.getByRole('button', { name: 'Přihlásit se' }).click();
  await page.goto('/klienti');
  await page.locator('#client-search').fill('Dvořáková');
  await page.locator('form[role=search] button').click();
  await expect(page.getByTestId('client-row')).toHaveCount(1);
});

test('krok produkt', async ({ page }) => {
  await page.goto('/prihlaseni');
  await page.getByLabel('Uživatelské jméno').fill('poradce');
  await page.getByLabel('Heslo').fill('Barkleys123!');
  await page.getByRole('button', { name: 'Přihlásit se' }).click();
  await page.goto('/objednavky/nova?klient=1');
  await page.getByRole('button', { name: 'Pokračovat' }).click();
  await expect(page.getByRole('heading', { name: 'Produkt', exact: true })).toBeVisible();
});
