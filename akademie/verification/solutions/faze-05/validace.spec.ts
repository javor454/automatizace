import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/prihlaseni');
  await page.getByLabel('Uživatelské jméno').fill('poradce');
  await page.getByLabel('Heslo').fill('Barkleys123!');
  await page.getByRole('button', { name: 'Přihlásit se' }).click();
  await expect(page.getByText('Dobrý den, Petra')).toBeVisible();
  await page.goto('/klienti/novy');
});

async function vyplnPlatneho(page: import('@playwright/test').Page) {
  await page.getByLabel('Jméno', { exact: true }).fill('Iva');
  await page.getByLabel('Příjmení').fill('Malá');
  await page.getByLabel('Rodné číslo').fill('925301/1240');
  await page.getByLabel('E-mail').fill('iva.mala@example.cz');
  await page.getByLabel('Telefon').fill('+420 777 555 666');
  await page.getByLabel('Ulice a č. p.').fill('Krátká 5');
  await page.getByLabel('Město').fill('Praha');
  await page.getByLabel('PSČ').fill('110 00');
}

test('prázdný formulář hlásí povinná pole', async ({ page }) => {
  await page.getByRole('button', { name: 'Uložit' }).click();
  await expect(page.getByText('Toto pole je povinné.')).toHaveCount(8);
});

test('neplatný e-mail', async ({ page }) => {
  await vyplnPlatneho(page);
  await page.getByLabel('E-mail').fill('iva.mala');
  await page.getByRole('button', { name: 'Uložit' }).click();
  await expect(page.getByText('Neplatný e-mail.')).toBeVisible();
});

test('nesmyslné rodné číslo', async ({ page }) => {
  await vyplnPlatneho(page);
  await page.getByLabel('Rodné číslo').fill('abc');
  await page.getByRole('button', { name: 'Uložit' }).click();
  await expect(page.getByText('Neplatné rodné číslo.')).toBeVisible();
});

test('telefon s písmeny', async ({ page }) => {
  await vyplnPlatneho(page);
  await page.getByLabel('Telefon').fill('777abc123');
  await page.getByRole('button', { name: 'Uložit' }).click();
  await expect(page.getByText('Neplatné telefonní číslo.')).toBeVisible();
});

test('prázdné město', async ({ page }) => {
  await vyplnPlatneho(page);
  await page.getByLabel('Město').fill('');
  await page.getByRole('button', { name: 'Uložit' }).click();
  await expect(page.getByText('Toto pole je povinné.')).toBeVisible();
});
