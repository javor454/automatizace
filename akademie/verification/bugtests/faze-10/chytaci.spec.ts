import { test, expect } from '@playwright/test';
import { login, klient, kPodpisu } from '../helpers';

test.beforeEach(async ({ page }) => {
  await page.request.post('/api/test/reset');
});

test('nejnovější poznámka nahoře', async ({ page }) => {
  await login(page, 'poradce', 'Petra');
  await page.request.post('/api/clients/1/notes', { data: { text: 'Starší' } });
  await page.request.post('/api/clients/1/notes', { data: { text: 'Novější' } });
  await page.goto('/klienti/1');
  await page.getByRole('tab', { name: 'Poznámky' }).click();
  await expect(page.getByRole('list', { name: 'Poznámky' }).getByRole('listitem').first()).toContainText('Novější');
});

void klient; void kPodpisu; void expect;
