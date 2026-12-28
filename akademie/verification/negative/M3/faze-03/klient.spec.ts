import { test, expect } from '@playwright/test';

test('poradce založí klienta', async ({ page }) => {
  await page.goto('/prihlaseni');
  await page.getByLabel('Uživatelské jméno').fill('poradce');
  await page.getByLabel('Heslo').fill('Barkleys123!');
  await page.getByRole('button', { name: 'Přihlásit se' }).click();
  await page.getByRole('link', { name: 'Nový klient' }).click();
  await page.getByLabel('Jméno', { exact: true }).fill('Iva');
  await page.getByLabel('Příjmení').fill('Malá');
  await page.getByLabel('Rodné číslo').fill('925301/1240');
  await page.getByLabel('E-mail').fill('iva.mala@example.cz');
  await page.getByLabel('Telefon').fill('+420 777 555 666');
  await page.getByLabel('Ulice a č. p.').fill('Krátká 5');
  await page.getByLabel('Město').fill('Praha');
  await page.getByLabel('PSČ').fill('110 00');
  await page.getByRole('button', { name: 'Uložit' }).click();
  await expect(page.getByRole('status')).toContainText('byl založen');
});
