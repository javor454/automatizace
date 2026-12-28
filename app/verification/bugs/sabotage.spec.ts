// One test per sabotage. Each is a reasonable test of the area, so the sabotage must break it.
import {
  test, expect, loginApi, loginUi, createClientApi, validClient, wizardToSignature, signInIframe, fillSavings, APP, SIGN,
} from '../fixtures';

test('P01 poradce se přihlásí', async ({ page }) => {
  await loginUi(page, 'poradce');
  await expect(page).toHaveURL(/\/prehled$/);
});

test('P02 klient jde založit', async ({ page }) => {
  await loginApi(page, 'poradce');
  expect((await page.request.post(`${APP}/api/clients`, { data: validClient() })).status()).toBe(201);
});

test('P03 hledání zúží výsledky', async ({ page }) => {
  await loginApi(page, 'poradce');
  await page.goto('/klienti?q=Dvořáková');
  await expect(page.getByTestId('client-row')).toHaveCount(1);
});

test('P04 krok 1 průvodce postoupí na produkt', async ({ page }) => {
  await loginApi(page, 'poradce');
  await page.goto('/objednavky/nova?klient=1');
  await page.getByRole('button', { name: 'Pokračovat' }).click();
  await expect(page.getByRole('heading', { name: 'Produkt', exact: true })).toBeVisible();
});

test('P05 neplatný e-mail je odmítnut', async ({ page }) => {
  await loginApi(page, 'poradce');
  const res = await page.request.post(`${APP}/api/clients`, { data: validClient({ email: 'spatne' }) });
  expect((await res.json()).error?.fields?.email).toBe('Neplatný e-mail.');
});

test('P06 povinná pole jsou vyžadována', async ({ page }) => {
  await loginApi(page, 'poradce');
  const res = await page.request.post(`${APP}/api/clients`, { data: validClient({ city: '' }) });
  expect((await res.json()).error?.fields?.city).toBe('Toto pole je povinné.');
});

test('P07 nesmyslné RČ je odmítnuto', async ({ page }) => {
  await loginApi(page, 'poradce');
  const res = await page.request.post(`${APP}/api/clients`, { data: validClient({ rc: 'abc' }) });
  expect((await res.json()).error?.fields?.rc).toBe('Neplatné rodné číslo.');
});

test('P08 pozdrav obsahuje křestní jméno', async ({ page }) => {
  await loginUi(page, 'poradce');
  await expect(page.getByText('Dobrý den, Petra')).toBeVisible();
});

test('P09 toast po založení klienta obsahuje jméno', async ({ page }) => {
  await loginApi(page, 'poradce');
  const res = await page.request.post(`${APP}/api/clients`, { data: validClient({ firstName: 'Iva', lastName: 'Malá' }) });
  expect((await res.json()).message).toContain('Iva');
});

test('P10 seznam klientů má 10 řádků', async ({ page }) => {
  await loginApi(page, 'poradce');
  await page.goto('/klienti');
  await expect(page.getByTestId('client-row')).toHaveCount(10);
});

test('P11 úrok ze 100 000 Kč je 4 000 Kč', async ({ page }) => {
  await loginApi(page, 'poradce');
  const res = await page.request.post(`${APP}/api/products/savings/interest`, { data: { amount: 100000 } });
  expect((await res.json()).interest).toBe(4000);
});

test('P12 schválí se vybraná objednávka', async ({ page }) => {
  await loginApi(page, 'manazer');
  await page.goto('/schvalovani');
  const row = page.getByRole('row').filter({ hasText: 'Petr Černý' });
  const number = (await row.getByRole('link').textContent())!;
  await row.getByRole('button', { name: 'Schválit' }).click();
  await expect(page.getByRole('status')).toContainText('byla schválena');
  await page.goto('/objednavky?stav=completed');
  await expect(page.getByRole('link', { name: number })).toBeVisible();
});

test('P13 úrok není nulový', async ({ page }) => {
  await loginApi(page, 'poradce');
  const res = await page.request.post(`${APP}/api/products/savings/interest`, { data: { amount: 50000 } });
  expect((await res.json()).interest).toBe(2000);
});

test('P14 koncept se uloží', async ({ page }) => {
  await loginApi(page, 'poradce');
  await page.goto('/objednavky/nova?klient=1');
  await page.getByRole('button', { name: 'Pokračovat' }).click();
  await fillSavings(page, '1000');
  await page.getByRole('button', { name: 'Uložit jako koncept' }).click();
  await expect(page.getByTestId('order-status')).toHaveText('Koncept');
});

test('P15 admin nevidí klienty', async ({ page }) => {
  await loginApi(page, 'admin');
  await page.goto('/prehled');
  await expect(page.getByRole('navigation', { name: 'Hlavní menu' }).getByRole('link', { name: 'Klienti' })).toHaveCount(0);
});

test('P16 podpis odemkne dokončení objednávky', async ({ page }) => {
  await loginApi(page, 'poradce');
  await wizardToSignature(page, 1, (p) => fillSavings(p));
  await signInIframe(page);
  await expect(page.getByRole('button', { name: 'Dokončit objednávku' })).toBeVisible();
});

test('P17 hláška nedostupného tabletu', async ({ page }) => {
  await loginApi(page, 'poradce');
  await wizardToSignature(page, 1, (p) => fillSavings(p));
  await page.route(`${SIGN}/api/tablet/status`, (route) => route.fulfill({ status: 500, body: 'x' }));
  const frame = page.frameLocator('iframe[title="Podpisový tablet"]');
  await frame.getByRole('button', { name: 'Připojit tablet' }).click();
  await expect(frame.getByRole('alert').filter({ hasText: 'Tablet není dostupný.' })).toBeVisible();
});

test('P18 smlouva jde stáhnout', async ({ page }) => {
  await loginApi(page, 'poradce');
  const docs = (await (await page.request.get(`${APP}/api/clients/4/documents`)).json()).items;
  expect((await page.request.get(`${APP}/api/documents/${docs[0].id}`)).status()).toBe(200);
});

test('P19 API detail klienta vrací e-mail', async ({ page }) => {
  await loginApi(page, 'poradce');
  const c = await createClientApi(page, { email: 'api.test@example.cz' });
  const body = await (await page.request.get(`${APP}/api/clients/${c.id}`)).json();
  expect(body.client.email).toBe('api.test@example.cz');
});

test('P20 schválení dokončí objednávku', async ({ page }) => {
  await loginApi(page, 'manazer');
  const items = (await (await page.request.get(`${APP}/api/approvals`)).json()).items;
  const target = items.find((o: any) => o.canApprove);
  const res = await page.request.post(`${APP}/api/orders/${target.id}/approve`);
  expect((await res.json()).order.status).toBe('completed');
});

test('P21 poznámka se uloží', async ({ page, ctl }) => {
  await ctl.withEnvFlags({ features: { notes: true } });
  await loginApi(page, 'poradce');
  await page.request.post(`${APP}/api/clients/1/notes`, { data: { text: 'Zapamatuj si mě' } });
  const items = (await (await page.request.get(`${APP}/api/clients/1/notes`)).json()).items;
  expect(items.map((n: any) => n.text)).toContain('Zapamatuj si mě');
});

test('P22 cizí poznámku nejde smazat', async ({ page, ctl }) => {
  await ctl.withEnvFlags({ features: { notes: true } });
  await loginApi(page, 'manazer');
  const id = (await (await page.request.post(`${APP}/api/clients/1/notes`, { data: { text: 'Manažerova' } })).json()).note.id;
  await page.context().clearCookies();
  await loginApi(page, 'poradce');
  expect((await page.request.delete(`${APP}/api/notes/${id}`)).status()).toBe(403);
});
