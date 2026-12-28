import { test, expect } from '@playwright/test';
import { login, klient, kPodpisu } from '../helpers';

test.beforeEach(async ({ page }) => {
  await page.request.post('/api/test/reset');
});

test('datum narození klientky', async ({ page }) => {
  await login(page, 'poradce', 'Petra');
  const res = await page.request.post('/api/clients', { data: klient() });
  const { client } = await res.json();
  await page.goto(`/klienti/${client.id}`);
  await expect(page.getByRole('definition').filter({ hasText: '1. 3. 1992' })).toBeVisible();
});

void klient; void kPodpisu; void expect;
