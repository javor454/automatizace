import { test, expect } from '@playwright/test';

test('poradce založí klientku Hanu', async ({ page }) => {
  // Otevřu přihlášení
  await page.goto('/prihlaseni');
  // Vyplním jméno
  await page.getByLabel('Uživatelské jméno').fill('poradce');
  // Vyplním heslo
  await page.getByLabel('Heslo').fill('Barkleys123!');
  // Přihlásím se
  await page.getByRole('button', { name: 'Přihlásit se' }).click();
  // Otevřu formulář nového klienta
  await page.getByRole('link', { name: 'Nový klient' }).click();
  // Jméno klientky
  await page.getByLabel('Jméno', { exact: true }).fill('Hana');
  // Příjmení
  await page.getByLabel('Příjmení').fill('Veselá');
  // Rodné číslo
  await page.getByLabel('Rodné číslo').fill('925301/1240');
  // E-mail
  await page.getByLabel('E-mail').fill('hana.vesela@example.cz');
  // Telefon
  await page.getByLabel('Telefon').fill('+420 606 111 222');
  // Ulice
  await page.getByLabel('Ulice a č. p.').fill('Dlouhá 10');
  // Město
  await page.getByLabel('Město').fill('Praha');
  // PSČ
  await page.getByLabel('PSČ').fill('110 00');
  // Uložím
  await page.getByRole('button', { name: 'Uložit' }).click();
  // Ověřím hlášku
  await expect(page.getByRole('status')).toContainText('Klient Hana Veselá byl založen.');
});
