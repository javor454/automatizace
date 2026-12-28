import { test, expect } from '@playwright/test';
import { login, klient, kPodpisu } from '../helpers';

test.beforeEach(async ({ page }) => {
  await page.request.post('/api/test/reset');
});

test('hledání podle RČ s lomítkem', async ({ page }) => {
  await login(page, 'poradce', 'Petra');
  await page.goto('/klienti');
  await page.getByLabel('Hledat klienta').fill('855612/3455');
  await page.getByRole('button', { name: 'Hledat' }).click();
  await expect(page.getByTestId('client-row')).toHaveCount(1);
});

test('stránkování neztratí klienta', async ({ page }) => {
  await login(page, 'poradce', 'Petra');
  await page.goto('/klienti?page=2');
  await expect(page.getByText('Zobrazeno 11–20 z 27')).toBeVisible();
  await expect(page.getByTestId('client-row').first()).toContainText('Kolář');
});

void klient; void kPodpisu; void expect;
