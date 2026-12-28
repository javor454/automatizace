import { test, expect } from '@playwright/test';
import { login, klient, kPodpisu } from '../helpers';

test.beforeEach(async ({ page }) => {
  await page.request.post('/api/test/reset');
});

test('toast po založení klienta', async ({ page }) => {
  await login(page, 'poradce', 'Petra');
  const k = klient({ firstName: 'Karolína', lastName: 'Nová' });
  await page.goto('/klienti/novy');
  await page.getByLabel('Jméno', { exact: true }).fill(k.firstName);
  await page.getByLabel('Příjmení').fill(k.lastName);
  await page.getByLabel('Rodné číslo').fill(k.rc);
  await page.getByLabel('E-mail').fill(k.email);
  await page.getByLabel('Telefon').fill(k.phone);
  await page.getByLabel('Ulice a č. p.').fill(k.street);
  await page.getByLabel('Město').fill(k.city);
  await page.getByLabel('PSČ').fill(k.psc);
  await page.getByRole('button', { name: 'Uložit' }).click();
  await expect(page.getByRole('status')).toHaveText('Klient Karolína Nová byl založen.');
});

void klient; void kPodpisu; void expect;
