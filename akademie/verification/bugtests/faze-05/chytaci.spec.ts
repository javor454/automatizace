import { test, expect } from '@playwright/test';
import { login, klient, kPodpisu } from '../helpers';

test.beforeEach(async ({ page }) => {
  await page.request.post('/api/test/reset');
});

test('neplatný kontrolní součet RČ', async ({ page }) => {
  await login(page, 'poradce', 'Petra');
  const res = await page.request.post('/api/clients', { data: klient({ rc: '900101/1235' }) });
  expect((await res.json()).error?.fields?.rc).toBe('Neplatné rodné číslo.');
});

test('telefon s 8 číslicemi', async ({ page }) => {
  await login(page, 'poradce', 'Petra');
  const res = await page.request.post('/api/clients', { data: klient({ phone: '77712345' }) });
  expect((await res.json()).error?.fields?.phone).toBe('Neplatné telefonní číslo.');
});

test('PSČ s písmenem', async ({ page }) => {
  await login(page, 'poradce', 'Petra');
  const res = await page.request.post('/api/clients', { data: klient({ psc: '11A00' }) });
  expect((await res.json()).error?.fields?.psc).toBe('Neplatné PSČ.');
});

test('duplicitní RČ bez lomítka', async ({ page }) => {
  await login(page, 'poradce', 'Petra');
  const res = await page.request.post('/api/clients', { data: klient({ rc: '8556123455' }) });
  expect(res.status()).toBe(409);
});

void klient; void kPodpisu; void expect;
