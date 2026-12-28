import { test, expect, loginApi, makeRc, validClient, createClientApi, APP } from '../fixtures';

test.beforeEach(async ({ page }) => {
  await loginApi(page, 'poradce');
});

async function submitNewClient(page: import('@playwright/test').Page, data: Record<string, string>) {
  await page.goto('/klienti/novy');
  const labels: Record<string, string> = {
    firstName: 'Jméno', lastName: 'Příjmení', rc: 'Rodné číslo', email: 'E-mail',
    phone: 'Telefon', street: 'Ulice a č. p.', city: 'Město', psc: 'PSČ',
  };
  for (const [k, label] of Object.entries(labels)) {
    if (data[k] !== undefined) await page.getByLabel(label, { exact: true }).fill(data[k]);
  }
  await page.getByRole('button', { name: 'Uložit' }).click();
}

const fieldError = (page: import('@playwright/test').Page, id: string) => page.locator(`#client-${id}-error`);

test('AC-CLI-01 tabulka klientů se sloupci, česky seřazená podle příjmení', async ({ page }) => {
  await page.goto('/klienti');
  await expect(page.getByRole('columnheader')).toHaveText(['Příjmení', 'Jméno', 'Rodné číslo', 'E-mail', 'Telefon', 'Stav']);
  const names = await page.getByTestId('client-row').locator('td:first-child').allTextContents();
  // Czech collation: Č after C, Ch after H.
  expect(names).toEqual(['Benešová', 'Čermák', 'Černý', 'Doležal', 'Dvořáková', 'Fiala', 'Hájková', 'Horák', 'Chalupa', 'Jelínková']);
});

test('AC-CLI-02 stránkování po 10 s informací o rozsahu', async ({ page }) => {
  await page.goto('/klienti');
  await expect(page.getByText('Zobrazeno 1–10 z 27')).toBeVisible();
  await page.getByRole('button', { name: 'Další' }).click();
  await expect(page.getByText('Zobrazeno 11–20 z 27')).toBeVisible();
  await expect(page.getByTestId('client-row').first().locator('td').first()).toHaveText('Kolář');
  await page.getByRole('button', { name: 'Stránka 3' }).click();
  await expect(page.getByTestId('client-row')).toHaveCount(7);
  await page.getByRole('button', { name: 'Předchozí' }).click();
  await expect(page.getByText('Zobrazeno 11–20 z 27')).toBeVisible();
});

test('AC-CLI-03 hledání bez ohledu na velikost písmen, diakritiku a lomítko v RČ', async ({ page }) => {
  await page.goto('/klienti');
  const search = async (q: string) => {
    await page.getByLabel('Hledat klienta').fill(q);
    await page.getByLabel('Hledat klienta').press('Enter');
  };
  await search('dvorakova');
  await expect(page.getByTestId('client-row')).toHaveCount(1);
  await search('855612/3455');
  await expect(page.getByTestId('client-row')).toHaveCount(1);
  await search('8556123455');
  await expect(page.getByTestId('client-row')).toHaveCount(1);
  await page.getByLabel('Hledat klienta').fill('NOVÁK');
  await page.getByRole('button', { name: 'Hledat' }).click();
  await expect(page.getByTestId('client-row').first()).toContainText('Novák');
});

test('AC-CLI-04 bez výsledků hláška', async ({ page }) => {
  await page.goto('/klienti?q=zzzzz');
  await expect(page.getByText('Žádný klient neodpovídá hledání.')).toBeVisible();
});

test('AC-CLI-05 tlačítko Nový klient vede na formulář', async ({ page }) => {
  await page.goto('/klienti');
  await page.getByRole('link', { name: 'Nový klient' }).click();
  await expect(page.getByRole('heading', { name: 'Nový klient' })).toBeVisible();
});

test('AC-CLI-06 seed: 27 + 12 klientů, 2 neaktivní v každé pobočce, klientka 855612/3455', async ({ page }) => {
  const praha = await (await page.request.get(`${APP}/api/clients?pageSize=100`)).json();
  expect(praha.total).toBe(27);
  expect(praha.items.filter((c: any) => c.status === 'inactive')).toHaveLength(2);
  expect(praha.items.some((c: any) => c.rc === '855612/3455')).toBe(true);
  await page.context().clearCookies();
  await loginApi(page, 'poradce.brno');
  const brno = await (await page.request.get(`${APP}/api/clients?pageSize=100`)).json();
  expect(brno.total).toBe(12);
  expect(brno.items.filter((c: any) => c.status === 'inactive')).toHaveLength(2);
});

test('AC-CLI-10 validace na serveru, chyby u polí po Uložit, stejné hlášky v API', async ({ page }) => {
  await submitNewClient(page, { ...validClient(), email: 'spatne' });
  await expect(fieldError(page, 'email')).toHaveText('Neplatný e-mail.');
  const res = await page.request.post(`${APP}/api/clients`, { data: validClient({ email: 'spatne' }) });
  expect(res.status()).toBe(400);
  expect((await res.json()).error.fields.email).toBe('Neplatný e-mail.');
});

test('AC-CLI-11 validace rodného čísla', async ({ page }) => {
  const cases: [string, string][] = [
    ['900101/1235', 'Neplatné rodné číslo.'], // checksum
    ['901301/0000', 'Neplatné rodné číslo.'], // month 13
    ['900230/0000', 'Neplatné rodné číslo.'], // Feb 30
    ['abc', 'Neplatné rodné číslo.'],
    ['520101/123', 'Podporujeme jen desetimístná rodná čísla.'],
  ];
  for (const [rc, msg] of cases) {
    const res = await page.request.post(`${APP}/api/clients`, { data: validClient({ rc }) });
    expect((await res.json()).error.fields.rc, rc).toBe(msg);
  }
  const ok = await page.request.post(`${APP}/api/clients`, { data: validClient({ rc: '900101/1239' }) });
  expect(ok.status()).toBe(201);
  const female = await page.request.post(`${APP}/api/clients`, { data: validClient({ rc: makeRc('1988-11-20', true).replace('/', '') }) });
  expect(female.status()).toBe(201);
});

test('AC-CLI-12 klient musí být plnoletý', async ({ page }) => {
  const now = new Date();
  const minor = `${now.getFullYear() - 17}-06-15`;
  await submitNewClient(page, { ...validClient(), rc: makeRc(minor) });
  await expect(fieldError(page, 'rc')).toHaveText('Klient musí být starší 18 let.');
});

test('AC-CLI-13 rodné číslo je unikátní bez ohledu na lomítko', async ({ page }) => {
  for (const rc of ['855612/3455', '8556123455']) {
    const res = await page.request.post(`${APP}/api/clients`, { data: validClient({ rc }) });
    expect(res.status(), rc).toBe(409);
    expect((await res.json()).error.fields.rc).toBe('Klient s tímto rodným číslem už existuje.');
  }
  await submitNewClient(page, { ...validClient(), rc: '8556123455' });
  await expect(fieldError(page, 'rc')).toHaveText('Klient s tímto rodným číslem už existuje.');
});

test('AC-CLI-14 e-mail', async ({ page }) => {
  for (const email of ['jan@seznam', 'jan novak@seznam.cz', 'jan.seznam.cz']) {
    const res = await page.request.post(`${APP}/api/clients`, { data: validClient({ email }) });
    expect((await res.json()).error.fields.email, email).toBe('Neplatný e-mail.');
  }
});

test('AC-CLI-15 telefon a jeho normalizace', async ({ page }) => {
  for (const phone of ['77712345', '7771234567', '+421777123456', 'abc']) {
    const res = await page.request.post(`${APP}/api/clients`, { data: validClient({ phone }) });
    expect((await res.json()).error.fields.phone, phone).toBe('Neplatné telefonní číslo.');
  }
  const created = await createClientApi(page, { phone: '777 123 456' });
  const detail = await (await page.request.get(`${APP}/api/clients/${created.id}`)).json();
  expect(detail.client.phone).toBe('+420777123456');
});

test('AC-CLI-16 PSČ', async ({ page }) => {
  for (const psc of ['11A00', '1100', '110 000']) {
    const res = await page.request.post(`${APP}/api/clients`, { data: validClient({ psc }) });
    expect((await res.json()).error.fields.psc, psc).toBe('Neplatné PSČ.');
  }
  expect((await page.request.post(`${APP}/api/clients`, { data: validClient({ psc: '11000' }) })).status()).toBe(201);
});

test('AC-CLI-17 povinná pole', async ({ page }) => {
  await submitNewClient(page, {});
  for (const f of ['firstName', 'lastName', 'rc', 'email', 'phone', 'street', 'city', 'psc']) {
    await expect(fieldError(page, f)).toHaveText('Toto pole je povinné.');
  }
});

test('AC-CLI-18 úspěšné uložení: toast a přesměrování na detail', async ({ page }) => {
  await submitNewClient(page, validClient({ firstName: 'Karolína', lastName: 'Nová' }));
  await expect(page.getByRole('status')).toContainText('Klient Karolína Nová byl založen.');
  await expect(page).toHaveURL(/\/klienti\/\d+$/);
  await expect(page.getByRole('heading', { name: 'Karolína Nová' })).toBeVisible();
});

test('AC-CLI-19 klient patří do pobočky přihlášeného', async ({ page }) => {
  await page.context().clearCookies();
  await loginApi(page, 'poradce.brno');
  const c = await createClientApi(page);
  const detail = await (await page.request.get(`${APP}/api/clients/${c.id}`)).json();
  expect(detail.client.branch).toBe('brno');
});

test('AC-CLI-20 úprava: RČ nejde změnit, detail hned ukáže nové hodnoty', async ({ page }) => {
  const c = await createClientApi(page);
  await page.goto(`/klienti/${c.id}`);
  await page.getByRole('button', { name: 'Upravit' }).click();
  await expect(page.getByLabel('Rodné číslo')).toBeDisabled();
  await page.getByLabel('Telefon').fill('+420 603 999 888');
  await page.getByLabel('Město').fill('Kladno');
  await page.getByRole('button', { name: 'Uložit' }).click();
  await expect(page.getByRole('status')).toContainText('Změny byly uloženy.');
  await expect(page.getByRole('definition').filter({ hasText: '+420 603 999 888' })).toBeVisible();
  await expect(page.getByRole('definition').filter({ hasText: 'Kladno' })).toBeVisible();
});

test('AC-CLI-21 deaktivace a aktivace; neaktivní nemůže dostat objednávku', async ({ page }) => {
  const c = await createClientApi(page);
  await page.goto(`/klienti/${c.id}`);
  await page.getByRole('button', { name: 'Deaktivovat' }).click();
  await expect(page.getByText('Neaktivní', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nová objednávka' })).toBeDisabled();
  const res = await page.request.post(`${APP}/api/orders`, { data: { clientId: c.id, product: 'savings_account', params: { deposit: 1000 } } });
  expect(res.status()).toBe(400);
  await page.getByRole('button', { name: 'Aktivovat' }).click();
  await expect(page.getByText('Aktivní', { exact: true })).toBeVisible();
});

test('AC-CLI-30 hlavička detailu s tlačítky', async ({ page }) => {
  await page.goto('/klienti?q=Dvořáková');
  await page.getByRole('link', { name: 'Dvořáková' }).click();
  await expect(page.getByRole('heading', { name: 'Jana Dvořáková' })).toBeVisible();
  await expect(page.getByText('Aktivní', { exact: true })).toBeVisible();
  for (const name of ['Upravit', 'Deaktivovat']) await expect(page.getByRole('button', { name })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Nová objednávka' })).toBeVisible();
});

test('AC-CLI-31 záložky Údaje, Objednávky, Dokumenty', async ({ page }) => {
  const list = await (await page.request.get(`${APP}/api/clients?q=Dvořáková`)).json();
  await page.goto(`/klienti/${list.items[0].id}`);
  await expect(page.getByRole('tab')).toHaveText(['Údaje', 'Objednávky', 'Dokumenty']);
  await expect(page.getByRole('tabpanel')).toContainText('Datum narození');
  await expect(page.getByRole('tabpanel')).toContainText('Věk');
  await page.getByRole('tab', { name: 'Objednávky' }).click();
  await expect(page.getByRole('tabpanel').getByRole('row')).toHaveCount(2);
  await page.getByRole('tab', { name: 'Dokumenty' }).click();
  await expect(page.getByRole('link', { name: /smlouva-OBJ-.*\.pdf/ })).toBeVisible();
});

test('AC-CLI-32 datum narození z RČ včetně ženského měsíce a století', async ({ page }) => {
  const woman = await createClientApi(page, { rc: makeRc('1988-11-20', true) });
  const man2000 = await createClientApi(page, { rc: makeRc('2003-02-01', false) });
  await page.goto(`/klienti/${woman.id}`);
  await expect(page.getByRole('definition').filter({ hasText: '20. 11. 1988' })).toBeVisible();
  const d2 = await (await page.request.get(`${APP}/api/clients/${man2000.id}`)).json();
  expect(d2.client.birthDate).toBe('2003-02-01');
  await page.goto('/klienti?q=855612');
  await page.getByRole('link', { name: 'Dvořáková' }).click();
  await expect(page.getByRole('definition').filter({ hasText: `12. 6. 1985` })).toBeVisible();
});
