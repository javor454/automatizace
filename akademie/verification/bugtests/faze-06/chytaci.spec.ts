import { test, expect } from '@playwright/test';
import { login, klient, kPodpisu } from '../helpers';

test.beforeEach(async ({ page }) => {
  await page.request.post('/api/test/reset');
});

test('detail po úpravě ukazuje nové hodnoty', async ({ page }) => {
  await login(page, 'poradce', 'Petra');
  await page.goto('/klienti/1');
  await page.getByRole('button', { name: 'Upravit' }).click();
  await page.getByLabel('Telefon').fill('+420 603 999 888');
  await page.getByRole('button', { name: 'Uložit' }).click();
  await expect(page.getByRole('definition').filter({ hasText: '+420 603 999 888' })).toBeVisible();
});

void klient; void kPodpisu; void expect;
