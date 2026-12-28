import { test, expect } from '@playwright/test';
import { login, klient, kPodpisu } from '../helpers';

test.beforeEach(async ({ page }) => {
  await page.request.post('/api/test/reset');
});

test('úrok nad 250 000 Kč', async ({ page }) => {
  await login(page, 'poradce', 'Petra');
  const res = await page.request.post('/api/products/savings/interest', { data: { amount: 300000 } });
  expect((await res.json()).interest).toBe(11000);
});

test('karta 55 000 Kč vyžaduje schválení', async ({ page }) => {
  await login(page, 'poradce', 'Petra');
  const res = await page.request.post('/api/orders/quote', { data: { product: 'credit_card', params: { limit: 55000, income: 50000 } } });
  expect((await res.json()).requiresApproval).toBe(true);
});

test('poplatek účtu v EUR', async ({ page }) => {
  await login(page, 'poradce', 'Petra');
  const res = await page.request.post('/api/orders/quote', { data: { product: 'current_account', params: { currency: 'EUR', debitCard: false } } });
  const lines = (await res.json()).lines;
  expect(lines.find((l: { label: string }) => l.label === 'Měsíční poplatek').value).toContain('EUR');
});

void klient; void kPodpisu; void expect;
