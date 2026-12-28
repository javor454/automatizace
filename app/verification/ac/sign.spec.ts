import { test, expect, loginApi, wizardToSignature, fillSavings, drawSignature, SIGN } from '../fixtures';

test.beforeEach(async ({ page }) => {
  await loginApi(page, 'poradce');
  await wizardToSignature(page, 1, (p) => fillSavings(p));
});

const frameOf = (page: import('@playwright/test').Page) => page.frameLocator('iframe[title="Podpisový tablet"]');

test('AC-SIGN-01 iframe s titulkem a orderId z jiného originu', async ({ page }) => {
  const src = await page.locator('iframe[title="Podpisový tablet"]').getAttribute('src');
  expect(src).toMatch(new RegExp(`^${SIGN}/\\?orderId=\\d+$`));
});

test('AC-SIGN-02 výchozí stav Odpojeno s tlačítkem Připojit tablet', async ({ page }) => {
  const f = frameOf(page);
  await expect(f.getByRole('status')).toHaveText('Odpojeno');
  await expect(f.getByRole('button', { name: 'Připojit tablet' })).toBeVisible();
});

test('AC-SIGN-03 připojování a stav Připojeno s plátnem a tlačítky', async ({ page }) => {
  const f = frameOf(page);
  await f.getByRole('button', { name: 'Připojit tablet' }).click();
  await expect(f.getByRole('status')).toHaveText('Připojování…');
  await expect(f.getByRole('progressbar', { name: 'Načítání' })).toBeVisible();
  await expect(f.getByRole('status')).toHaveText('Připojeno');
  await expect(f.getByLabel('Plocha pro podpis')).toBeVisible();
  await expect(f.getByRole('button', { name: 'Smazat' })).toBeVisible();
  await expect(f.getByRole('button', { name: 'Potvrdit podpis' })).toBeVisible();
});

test('AC-SIGN-04 tablet offline, 5xx i výpadek: hláška a Zkusit znovu', async ({ page }) => {
  const f = frameOf(page);
  for (const fulfill of [{ json: { online: false } }, { status: 503, body: 'down' }]) {
    await page.route(`${SIGN}/api/tablet/status`, (route) => route.fulfill(fulfill));
    await f.getByRole('button', { name: /Připojit tablet|Zkusit znovu/ }).click();
    await expect(f.getByRole('alert').filter({ hasText: 'Tablet není dostupný.' })).toBeVisible();
    await expect(f.getByRole('button', { name: 'Zkusit znovu' })).toBeVisible();
    await page.unroute(`${SIGN}/api/tablet/status`);
  }
  await page.route(`${SIGN}/api/tablet/status`, (route) => route.abort());
  await f.getByRole('button', { name: 'Zkusit znovu' }).click();
  await expect(f.getByRole('alert').filter({ hasText: 'Tablet není dostupný.' })).toBeVisible();
  await page.unroute(`${SIGN}/api/tablet/status`);
  await f.getByRole('button', { name: 'Zkusit znovu' }).click();
  await expect(f.getByRole('status')).toHaveText('Připojeno');
});

test('AC-SIGN-05 krátký podpis je odmítnut', async ({ page }) => {
  const f = frameOf(page);
  await f.getByRole('button', { name: 'Připojit tablet' }).click();
  await expect(f.getByLabel('Plocha pro podpis')).toBeVisible();
  await f.getByRole('button', { name: 'Potvrdit podpis' }).click();
  await expect(f.getByText('Podpis je příliš krátký. Podepište se prosím znovu.')).toBeVisible();
  await drawSignature(page, 3);
  await f.getByRole('button', { name: 'Potvrdit podpis' }).click();
  await expect(f.getByText('Podpis je příliš krátký. Podepište se prosím znovu.')).toBeVisible();
});

test('AC-SIGN-06 Smazat vyčistí plátno', async ({ page }) => {
  const f = frameOf(page);
  await f.getByRole('button', { name: 'Připojit tablet' }).click();
  await expect(f.getByLabel('Plocha pro podpis')).toBeVisible();
  await drawSignature(page);
  await f.getByRole('button', { name: 'Smazat' }).click();
  await f.getByRole('button', { name: 'Potvrdit podpis' }).click();
  await expect(f.getByText('Podpis je příliš krátký. Podepište se prosím znovu.')).toBeVisible();
});

test('AC-SIGN-07 potvrzení: stav Podepsáno a zpráva rodiči', async ({ page }) => {
  const f = frameOf(page);
  await f.getByRole('button', { name: 'Připojit tablet' }).click();
  await expect(f.getByLabel('Plocha pro podpis')).toBeVisible();
  await drawSignature(page);
  const signatureCall = page.waitForResponse((r) => r.url() === `${SIGN}/api/signatures` && r.status() === 201);
  await f.getByRole('button', { name: 'Potvrdit podpis' }).click();
  await signatureCall;
  await expect(f.getByRole('status')).toHaveText('Podepsáno ✓');
  await expect(page.getByText('Dokument byl podepsán.')).toBeVisible();
});

test('AC-SIGN-08 relace vyprší po 120 s nečinnosti', async ({ page }) => {
  await page.clock.install();
  const f = frameOf(page);
  // clock applies to new documents, so walk the wizard again
  await wizardToSignature(page, 1, (p) => fillSavings(p));
  await f.getByRole('button', { name: 'Připojit tablet' }).click();
  await page.clock.runFor(2000);
  await expect(f.getByLabel('Plocha pro podpis')).toBeVisible();
  await page.clock.runFor(110_000);
  await expect(f.getByText('Relace vypršela.')).toBeHidden();
  await page.clock.runFor(15_000);
  await expect(f.getByText('Relace vypršela.')).toBeVisible();
  await f.getByRole('button', { name: 'Začít znovu' }).click();
  await expect(f.getByRole('button', { name: 'Připojit tablet' })).toBeVisible();
});

test('AC-SIGN-09 rodič po zprávě ukáže hlášku a tlačítko Dokončit objednávku', async ({ page }) => {
  const f = frameOf(page);
  await expect(page.getByRole('button', { name: 'Dokončit objednávku' })).toHaveCount(0);
  await f.getByRole('button', { name: 'Připojit tablet' }).click();
  await expect(f.getByLabel('Plocha pro podpis')).toBeVisible();
  await drawSignature(page);
  await f.getByRole('button', { name: 'Potvrdit podpis' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Dokument byl podepsán.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Dokončit objednávku' })).toBeVisible();
});
