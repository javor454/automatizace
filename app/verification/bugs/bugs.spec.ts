// One test per hidden bug. Each asserts the *correct* behaviour from spec-app, so it fails
// when its bug is on and passes otherwise (checked by bug-runner.ts).
import {
  test, expect, loginApi, loginUi, createClientApi, makeRc, validClient,
  wizardToSignature, fillSavings, fillCard, APP, SIGN,
} from '../fixtures';

test('B01 zablokovaný uživatel se nepřihlásí', async ({ page }) => {
  await loginUi(page, 'blokovany');
  await expect(page.getByRole('alert')).toHaveText('Účet je zablokovaný. Kontaktujte administrátora.');
  await expect(page).toHaveURL(/\/prihlaseni$/);
});

test('B02 toast po založení obsahuje jméno a příjmení', async ({ page }) => {
  await loginApi(page, 'poradce');
  await page.goto('/klienti/novy');
  const data = validClient({ firstName: 'Karolína', lastName: 'Nová' });
  await page.getByLabel('Jméno', { exact: true }).fill(data.firstName);
  await page.getByLabel('Příjmení').fill(data.lastName);
  await page.getByLabel('Rodné číslo').fill(data.rc);
  await page.getByLabel('E-mail').fill(data.email);
  await page.getByLabel('Telefon').fill(data.phone);
  await page.getByLabel('Ulice a č. p.').fill(data.street);
  await page.getByLabel('Město').fill(data.city);
  await page.getByLabel('PSČ').fill(data.psc);
  await page.getByRole('button', { name: 'Uložit' }).click();
  await expect(page.getByRole('status')).toHaveText('Klient Karolína Nová byl založen.');
});

test('B03 datum narození ženy podle RČ', async ({ page }) => {
  await loginApi(page, 'poradce');
  const c = await createClientApi(page, { rc: makeRc('1988-11-20', true) });
  await page.goto(`/klienti/${c.id}`);
  await expect(page.getByRole('definition').filter({ hasText: '20. 11. 1988' })).toBeVisible();
});

test('B04 hledání podle RČ s lomítkem', async ({ page }) => {
  await loginApi(page, 'poradce');
  await page.goto('/klienti');
  await page.getByLabel('Hledat klienta').fill('855612/3455');
  await page.getByRole('button', { name: 'Hledat' }).click();
  await expect(page.getByTestId('client-row')).toHaveCount(1);
});

test('B05 stránkování neztratí žádného klienta', async ({ page }) => {
  await loginApi(page, 'poradce');
  await page.goto('/klienti');
  const names: string[] = [];
  for (const p of [1, 2, 3]) {
    await page.getByRole('button', { name: `Stránka ${p}` }).click();
    await expect(page.getByText(`Zobrazeno ${(p - 1) * 10 + 1}–`)).toBeVisible();
    await expect(page.getByTestId('client-row').first()).toBeVisible();
    names.push(...(await page.getByTestId('client-row').locator('td:first-child').allTextContents()));
  }
  expect(new Set(names).size).toBe(27);
  expect(names).toContain('Kolář');
});

test('B06 RČ s neplatným kontrolním součtem neprojde', async ({ page }) => {
  await loginApi(page, 'poradce');
  const res = await page.request.post(`${APP}/api/clients`, { data: validClient({ rc: '900101/1235' }) });
  expect(res.status()).toBe(400);
  expect((await res.json()).error.fields.rc).toBe('Neplatné rodné číslo.');
});

test('B07 telefon s 8 číslicemi neprojde', async ({ page }) => {
  await loginApi(page, 'poradce');
  const res = await page.request.post(`${APP}/api/clients`, { data: validClient({ phone: '77712345' }) });
  expect((await res.json()).error?.fields?.phone).toBe('Neplatné telefonní číslo.');
});

test('B08 PSČ s písmenem neprojde', async ({ page }) => {
  await loginApi(page, 'poradce');
  const res = await page.request.post(`${APP}/api/clients`, { data: validClient({ psc: '11A00' }) });
  expect((await res.json()).error?.fields?.psc).toBe('Neplatné PSČ.');
});

test('B09 duplicitní RČ bez lomítka neprojde', async ({ page }) => {
  await loginApi(page, 'poradce');
  const res = await page.request.post(`${APP}/api/clients`, { data: validClient({ rc: '8556123455' }) });
  expect(res.status()).toBe(409);
});

test('B10 po úpravě detail ukáže nové hodnoty bez reloadu', async ({ page }) => {
  await loginApi(page, 'poradce');
  const c = await createClientApi(page);
  await page.goto(`/klienti/${c.id}`);
  await page.getByRole('button', { name: 'Upravit' }).click();
  await page.getByLabel('Telefon').fill('+420 603 999 888');
  await page.getByRole('button', { name: 'Uložit' }).click();
  await expect(page.getByRole('status')).toContainText('Změny byly uloženy.');
  await expect(page.getByRole('definition').filter({ hasText: '+420 603 999 888' })).toBeVisible();
});

test('B11 úrok spořicího účtu nad 250 000 Kč', async ({ page }) => {
  await loginApi(page, 'poradce');
  await page.goto('/objednavky/nova?klient=1');
  await page.getByRole('button', { name: 'Pokračovat' }).click();
  await fillSavings(page, '300000');
  await expect(page.locator('.calc-value')).toHaveText('11 000 Kč');
});

test('B12 karta s limitem 55 000 Kč vyžaduje schválení', async ({ page }) => {
  await loginApi(page, 'poradce');
  await page.goto('/objednavky/nova?klient=1');
  await page.getByRole('button', { name: 'Pokračovat' }).click();
  await fillCard(page, '55000', '50000');
  await page.getByRole('button', { name: 'Pokračovat' }).click();
  await expect(page.getByText('Objednávka bude vyžadovat schválení manažerem.')).toBeVisible();
});

test('B13 souhrn účtu v EUR ukazuje EUR', async ({ page }) => {
  await loginApi(page, 'poradce');
  await page.goto('/objednavky/nova?klient=1');
  await page.getByRole('button', { name: 'Pokračovat' }).click();
  await page.getByLabel('Běžný účet').check();
  await page.getByLabel('Měna').selectOption('EUR');
  await page.getByRole('button', { name: 'Pokračovat' }).click();
  await expect(page.getByRole('definition').filter({ hasText: /^0\sEUR$/ })).toBeVisible();
});

test('B14 poradce nesmí na schvalování', async ({ page }) => {
  await loginApi(page, 'poradce');
  await page.goto('/schvalovani');
  await expect(page.getByRole('heading', { name: 'Přístup odepřen' })).toBeVisible();
});

test('B15 manažer nemůže schválit vlastní objednávku', async ({ page }) => {
  await loginApi(page, 'manazer');
  await page.goto('/schvalovani');
  await expect(page.getByRole('row').filter({ hasText: 'Eva Procházková' }).getByRole('button', { name: 'Schválit' })).toHaveCount(0);
});

test('B16 poradce z Prahy neotevře klienta z Brna', async ({ page }) => {
  await loginApi(page, 'poradce');
  await page.goto('/klienti/28');
  await expect(page.getByRole('heading', { name: 'Přístup odepřen' })).toBeVisible();
});

test('B17 prázdný podpis nejde potvrdit', async ({ page }) => {
  await loginApi(page, 'poradce');
  await wizardToSignature(page, 1, (p) => fillSavings(p));
  const frame = page.frameLocator('iframe[title="Podpisový tablet"]');
  await frame.getByRole('button', { name: 'Připojit tablet' }).click();
  await frame.getByRole('button', { name: 'Potvrdit podpis' }).click();
  await expect(frame.getByText('Podpis je příliš krátký. Podepište se prosím znovu.')).toBeVisible();
});

test('B18 nedostupný tablet ukáže hlášku a Zkusit znovu', async ({ page }) => {
  await loginApi(page, 'poradce');
  await wizardToSignature(page, 1, (p) => fillSavings(p));
  await page.route(`${SIGN}/api/tablet/status`, (route) => route.fulfill({ json: { online: false } }));
  const frame = page.frameLocator('iframe[title="Podpisový tablet"]');
  await frame.getByRole('button', { name: 'Připojit tablet' }).click();
  await expect(frame.getByText('Tablet není dostupný.')).toBeVisible();
  await expect(frame.getByRole('button', { name: 'Zkusit znovu' })).toBeVisible();
});

test('B19 stažená smlouva má číslo objednávky v názvu', async ({ page }) => {
  await loginApi(page, 'poradce');
  await page.goto('/objednavky?stav=completed');
  const link = page.getByRole('link', { name: /OBJ-/ }).first();
  const number = (await link.textContent())!;
  await link.click();
  const download = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Stáhnout smlouvu' }).click();
  expect((await download).suggestedFilename()).toBe(`smlouva-${number}.pdf`);
});

test('B20 API objednávky neprozradí hash hesla', async ({ page }) => {
  await loginApi(page, 'poradce');
  const body = await (await page.request.get(`${APP}/api/orders/1`)).json();
  expect(body.order.createdBy).not.toHaveProperty('passwordHash');
});

test('B21 přehled: zarovnané dlaždice a zlaté tlačítko Nový klient', async ({ page }) => {
  await loginApi(page, 'poradce');
  await page.goto('/prehled');
  await expect(page.getByRole('link', { name: 'Nový klient' })).toHaveCSS('background-color', 'rgb(201, 162, 39)');
  const tops = await page.getByTestId(/dashboard-tile-/).evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBe(1);
});

test('B22 nejnovější poznámka je nahoře', async ({ page, ctl }) => {
  await ctl.withEnvFlags({ features: { notes: true } });
  await loginApi(page, 'poradce');
  await page.request.post(`${APP}/api/clients/1/notes`, { data: { text: 'Starší poznámka' } });
  await page.request.post(`${APP}/api/clients/1/notes`, { data: { text: 'Novější poznámka' } });
  await page.goto('/klienti/1');
  await page.getByRole('tab', { name: 'Poznámky' }).click();
  await expect(page.getByRole('list', { name: 'Poznámky' }).getByRole('listitem').first()).toContainText('Novější poznámka');
});

