import {
  test, expect, loginApi, createClientApi, createOrderApi, submitAndSignApi, wizardToSignature, signInIframe,
  fillSavings, fillCard, pdfLineSegments, APP, NBSP,
} from '../fixtures';

test.beforeEach(async ({ page }) => {
  await loginApi(page, 'poradce');
});

const kc = (n: string) => `${n.replace(/ /g, NBSP)}${NBSP}Kč`;

test.describe('Produkty', () => {
  test('AC-PRD-01 běžný účet: měna a poplatek ve měně účtu', async ({ page }) => {
    for (const currency of ['CZK', 'EUR']) {
      const res = await page.request.post(`${APP}/api/orders/quote`, { data: { product: 'current_account', params: { currency, debitCard: true } } });
      const { lines } = await res.json();
      const fee = lines.find((l: any) => l.label === 'Měsíční poplatek').value;
      expect(fee).toBe(currency === 'CZK' ? `0${NBSP}Kč` : `0${NBSP}EUR`);
      expect(lines.find((l: any) => l.label === 'Debetní karta').value).toBe('Ano');
    }
  });

  test('AC-PRD-02 spořicí účet: odstupňovaný úrok a limity vkladu', async ({ page }) => {
    const cases: [number, number][] = [[0, 0], [100000, 4000], [250000, 10000], [250001, 10000], [300000, 11000], [1000000, 25000]];
    for (const [amount, interest] of cases) {
      const res = await page.request.post(`${APP}/api/products/savings/interest`, { data: { amount } });
      expect((await res.json()).interest, String(amount)).toBe(interest);
    }
    const tooMuch = await page.request.post(`${APP}/api/orders/quote`, { data: { product: 'savings_account', params: { deposit: 1000001 } } });
    expect((await tooMuch.json()).error.fields.deposit).toBe('Počáteční vklad může být nejvýš 1 000 000 Kč.');
    await page.goto('/objednavky/nova?klient=1');
    await page.getByRole('button', { name: 'Pokračovat' }).click();
    await fillSavings(page, '300000');
    await expect(page.locator('.calc-value')).toHaveText(kc('11 000'));
  });

  test('AC-PRD-03 kreditní karta: rozsah, krok, 3× příjem a hranice schválení', async ({ page }) => {
    const quote = async (limit: number, income = 100000) =>
      page.request.post(`${APP}/api/orders/quote`, { data: { product: 'credit_card', params: { limit, income } } });
    expect((await (await quote(5000)).json()).error.fields.limit).toBe('Limit musí být mezi 10 000 a 200 000 Kč.');
    expect((await (await quote(205000)).json()).error.fields.limit).toBe('Limit musí být mezi 10 000 a 200 000 Kč.');
    expect((await (await quote(12500)).json()).error.fields.limit).toBe('Limit musí být v násobcích 5 000 Kč.');
    expect((await (await quote(100000, 30000)).json()).error.fields.limit).toBe('Limit může být nejvýš trojnásobek příjmu.');
    expect((await (await quote(50000)).json()).requiresApproval).toBe(false);
    expect((await (await quote(55000)).json()).requiresApproval).toBe(true);
  });
});

test.describe('Průvodce objednávkou', () => {
  test('AC-ORD-01 ukazatel kroků se zvýrazněným krokem', async ({ page }) => {
    await page.goto('/objednavky/nova');
    const steps = page.getByRole('list', { name: 'Kroky objednávky' }).getByRole('listitem');
    await expect(steps).toHaveText(['1 Klient', '2 Produkt', '3 Souhrn', '4 Podpis']);
    await expect(steps.nth(0)).toHaveAttribute('aria-current', 'step');
  });

  test('AC-ORD-02 výběr klienta: vyhledání, předvyplnění, neaktivní nejde vybrat', async ({ page }) => {
    await page.goto('/objednavky/nova');
    await page.getByLabel('Hledat klienta').fill('Veselá');
    await page.getByRole('button', { name: 'Hledat' }).click();
    await expect(page.getByRole('row').filter({ hasText: 'Veselá' }).getByRole('button', { name: 'Vybrat' })).toBeDisabled();
    await page.getByLabel('Hledat klienta').fill('Novák');
    await page.getByRole('button', { name: 'Hledat' }).click();
    await page.getByRole('row').filter({ hasText: 'Jan Novák' }).getByRole('button', { name: 'Vybrat' }).click();
    await expect(page.getByText('Vybraný klient: Jan Novák')).toBeVisible();
    await page.goto('/objednavky/nova?klient=4');
    await expect(page.getByText('Vybraný klient: Jana Dvořáková')).toBeVisible();
    await page.goto('/objednavky/nova');
    await page.getByRole('button', { name: 'Pokračovat' }).click();
    await expect(page.getByRole('alert')).toHaveText('Vyberte klienta.');
  });

  test('AC-ORD-03 výběr produktu, parametry s validací a živá kalkulačka', async ({ page }) => {
    await page.goto('/objednavky/nova?klient=1');
    await page.getByRole('button', { name: 'Pokračovat' }).click();
    await page.getByRole('button', { name: 'Pokračovat' }).click();
    await expect(page.getByText('Vyberte produkt.')).toBeVisible();
    await fillCard(page, '12500');
    await page.getByRole('button', { name: 'Pokračovat' }).click();
    await expect(page.getByText('Limit musí být v násobcích 5 000 Kč.')).toBeVisible();
    await fillSavings(page, '100000');
    await expect(page.locator('.calc-value')).toHaveText(kc('4 000'));
    await page.getByLabel('Počáteční vklad (Kč)').fill('250000');
    await expect(page.locator('.calc-value')).toHaveText(kc('10 000'));
  });

  test('AC-ORD-04 souhrn s hodnotami, informací o schválení a povinným souhlasem', async ({ page }) => {
    await page.goto('/objednavky/nova?klient=1');
    await page.getByRole('button', { name: 'Pokračovat' }).click();
    await fillCard(page, '80000', '40000');
    await page.getByRole('button', { name: 'Pokračovat' }).click();
    await expect(page.getByRole('heading', { name: 'Souhrn objednávky' })).toBeVisible();
    await expect(page.getByText('Jan Novák')).toBeVisible();
    await expect(page.getByRole('definition').filter({ hasText: kc('80 000') })).toBeVisible();
    await expect(page.getByText('Objednávka bude vyžadovat schválení manažerem.')).toBeVisible();
    await page.getByRole('button', { name: 'Pokračovat' }).click();
    await expect(page.getByText('Bez souhlasu s obchodními podmínkami nelze pokračovat.')).toBeVisible();
  });

  test('AC-ORD-05 Zpět zachová data, koncept jde uložit v kroku 2 i 3', async ({ page }) => {
    await page.goto('/objednavky/nova?klient=1');
    await page.getByRole('button', { name: 'Pokračovat' }).click();
    await fillSavings(page, '120000');
    await page.getByRole('button', { name: 'Pokračovat' }).click();
    await page.getByRole('button', { name: 'Zpět' }).click();
    await expect(page.getByLabel('Spořicí účet')).toBeChecked();
    await expect(page.getByLabel('Počáteční vklad (Kč)')).toHaveValue('120000');
    await page.getByRole('button', { name: 'Uložit jako koncept' }).click();
    await expect(page.getByRole('status')).toContainText(/Koncept OBJ-\d{4}-\d{6} byl uložen\./);
    await expect(page.getByTestId('order-status')).toHaveText('Koncept');
    await page.getByRole('button', { name: 'Pokračovat v objednávce' }).click();
    await expect(page.getByLabel('Počáteční vklad (Kč)')).toHaveValue('120000');
    await page.getByRole('button', { name: 'Pokračovat' }).click();
    await page.getByRole('button', { name: 'Uložit jako koncept' }).click();
    await expect(page.getByRole('status')).toContainText('byl uložen.');
  });

  test('AC-ORD-06 krok Podpis: iframe a dokončení po zprávě o podpisu', async ({ page }) => {
    await wizardToSignature(page, 1, (p) => fillSavings(p));
    await expect(page.locator('iframe[title="Podpisový tablet"]')).toBeVisible();
    await signInIframe(page);
    await expect(page.getByText('Dokument byl podepsán.')).toBeVisible();
    await page.getByRole('button', { name: 'Dokončit objednávku' }).click();
    await expect(page.getByTestId('order-status')).toHaveText('Dokončeno');
  });

  test('AC-ORD-07 číslo objednávky OBJ-rok-6 číslic, vzestupně', async ({ page }) => {
    const c = await createClientApi(page);
    const a = await createOrderApi(page, c.id, 'savings_account', { deposit: 1000 });
    const b = await createOrderApi(page, c.id, 'savings_account', { deposit: 2000 });
    const year = new Date().getFullYear();
    expect(a.number).toMatch(new RegExp(`^OBJ-${year}-\\d{6}$`));
    expect(Number(b.number.slice(-6))).toBe(Number(a.number.slice(-6)) + 1);
  });
});

test.describe('Stavy a schvalování', () => {
  test('AC-ORD-10 po podpisu Dokončeno nebo Ke schválení', async ({ page }) => {
    const c = await createClientApi(page);
    const small = await submitAndSignApi(page, (await createOrderApi(page, c.id, 'credit_card', { limit: 50000, income: 50000 })).id);
    expect(small.status).toBe('completed');
    const big = await submitAndSignApi(page, (await createOrderApi(page, c.id, 'credit_card', { limit: 55000, income: 50000 })).id);
    expect(big.status).toBe('pending_approval');
  });

  test('AC-ORD-11 smlouva PDF v dokumentech klienta se správným názvem', async ({ page }) => {
    const c = await createClientApi(page, { firstName: 'Šárka', lastName: 'Žlutá' });
    const done = await submitAndSignApi(page, (await createOrderApi(page, c.id, 'savings_account', { deposit: 5000 })).id);
    await page.goto(`/klienti/${c.id}`);
    await page.getByRole('tab', { name: 'Dokumenty' }).click();
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('link', { name: `smlouva-${done.number}.pdf` }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe(`smlouva-${done.number}.pdf`);
    const res = await page.request.get(`${APP}/api/documents/${done.documentId}`);
    const body = await res.body();
    expect(body.subarray(0, 5).toString()).toBe('%PDF-');
    expect(res.headers()['content-type']).toBe('application/pdf');
    expect(pdfLineSegments(body), 'podpis v PDF').toBeGreaterThanOrEqual(3);
  });

  test('AC-ORD-11 smlouva obsahuje podpis nakreslený na tabletu', async ({ page }) => {
    const c = await createClientApi(page);
    await wizardToSignature(page, c.id, (p) => fillSavings(p));
    await signInIframe(page);
    await page.getByRole('button', { name: 'Dokončit objednávku' }).click();
    const download = page.waitForEvent('download');
    await page.getByRole('link', { name: 'Stáhnout smlouvu' }).click();
    const { readFileSync } = await import('node:fs');
    const pdf = readFileSync((await (await download).path())!);
    expect(pdfLineSegments(pdf)).toBeGreaterThanOrEqual(15);
  });

  test('AC-ORD-12 princip čtyř očí', async ({ page }) => {
    await page.context().clearCookies();
    await loginApi(page, 'manazer');
    await page.goto('/schvalovani');
    const own = page.getByRole('row').filter({ hasText: 'Eva Procházková' });
    await expect(own.getByRole('button', { name: 'Schválit' })).toHaveCount(0);
    await expect(own).toContainText('Vlastní objednávku nelze schválit.');
    const items = (await (await page.request.get(`${APP}/api/approvals`)).json()).items;
    const ownId = items.find((o: any) => o.clientName === 'Eva Procházková').id;
    expect((await page.request.post(`${APP}/api/orders/${ownId}/approve`)).status()).toBe(403);
  });

  test('AC-ORD-13 zrušení konceptu s potvrzením', async ({ page }) => {
    const c = await createClientApi(page);
    const o = await createOrderApi(page, c.id, 'savings_account', { deposit: 1000 });
    await page.goto(`/objednavky/${o.id}`);
    await page.getByRole('button', { name: 'Zrušit objednávku' }).click();
    await expect(page.getByRole('dialog')).toContainText(`Opravdu chcete zrušit objednávku ${o.number}?`);
    await page.getByRole('button', { name: 'Ano, zrušit' }).click();
    await expect(page.getByTestId('order-status')).toHaveText('Zrušeno');
    await expect(page.getByRole('button', { name: 'Zrušit objednávku' })).toHaveCount(0);
  });

  test('AC-ORD-20 seznam objednávek s filtrem stavu', async ({ page }) => {
    await page.goto('/objednavky');
    await expect(page.getByRole('columnheader')).toHaveText(['Číslo', 'Klient', 'Produkt', 'Stav', 'Vytvořil', 'Datum']);
    await expect(page.getByRole('row')).toHaveCount(11);
    await page.getByLabel('Stav').selectOption({ label: 'Ke schválení' });
    await expect(page.getByTestId('order-status')).toHaveText(Array(4).fill('Ke schválení'));
  });

  test('AC-ORD-21 detail objednávky s historií a pokračováním konceptu', async ({ page }) => {
    await page.goto('/objednavky?stav=pending_approval');
    await page.getByRole('row').filter({ hasText: 'Jan Novák' }).getByRole('link').click();
    await expect(page.getByRole('heading', { name: /Objednávka OBJ-/ })).toBeVisible();
    const history = page.getByRole('table');
    await expect(history.getByRole('row')).toHaveCount(4);
    await expect(history).toContainText('Petra Poradcová');
    await page.goto('/objednavky?stav=draft');
    await page.getByRole('link', { name: /OBJ-/ }).first().click();
    await page.getByRole('button', { name: 'Pokračovat v objednávce' }).click();
    await expect(page.getByRole('heading', { name: 'Produkt', exact: true })).toBeVisible();
  });

  test('AC-ORD-22 fronta ke schválení jen pro manažera', async ({ page }) => {
    await page.context().clearCookies();
    await loginApi(page, 'manazer');
    await page.goto('/schvalovani');
    await expect(page.getByRole('heading', { name: 'Ke schválení' })).toBeVisible();
    await expect(page.getByRole('row')).toHaveCount(5);
    await expect(page.getByRole('button', { name: 'Schválit' })).toHaveCount(3);
    await expect(page.getByRole('button', { name: 'Zamítnout' })).toHaveCount(3);
  });

  test('AC-ORD-23 zamítnutí vyžaduje důvod', async ({ page }) => {
    await page.context().clearCookies();
    await loginApi(page, 'manazer');
    await page.goto('/schvalovani');
    await page.getByRole('row').filter({ hasText: 'Jan Novák' }).getByRole('button', { name: 'Zamítnout' }).click();
    await page.getByLabel('Důvod zamítnutí').fill('krátký');
    await page.getByRole('button', { name: 'Zamítnout objednávku' }).click();
    await expect(page.getByRole('dialog')).toContainText('Uveďte důvod zamítnutí (alespoň 10 znaků).');
    await page.getByLabel('Důvod zamítnutí').fill('Klient nedoložil příjem.');
    await page.getByRole('button', { name: 'Zamítnout objednávku' }).click();
    await expect(page.getByRole('status')).toContainText('byla zamítnuta');
    await expect(page.getByRole('row').filter({ hasText: 'Jan Novák' })).toHaveCount(0);
  });

  test('AC-ORD-24 schválení dokončí objednávku a vytvoří smlouvu', async ({ page }) => {
    await page.context().clearCookies();
    await loginApi(page, 'manazer');
    await page.goto('/schvalovani');
    const row = page.getByRole('row').filter({ hasText: 'Lucie Novotná' });
    const number = (await row.getByRole('link').textContent())!;
    await row.getByRole('button', { name: 'Schválit' }).click();
    await expect(page.getByRole('status')).toContainText(`Objednávka ${number} byla schválena.`);
    await page.getByRole('link', { name: 'Objednávky', exact: true }).click();
    await page.getByRole('link', { name: number }).click();
    await expect(page.getByRole('heading', { name: `Objednávka ${number}` })).toBeVisible();
    await expect(page.getByTestId('order-status')).toHaveText('Dokončeno');
    await expect(page.getByRole('link', { name: 'Stáhnout smlouvu' })).toBeVisible();
  });

  test('AC-ORD-25 seed objednávek v Praze', async ({ page }) => {
    const all = (await (await page.request.get(`${APP}/api/orders`)).json()).items;
    const count = (s: string) => all.filter((o: any) => o.status === s).length;
    expect(count('pending_approval')).toBe(4);
    expect(count('completed')).toBe(4);
    expect(count('draft')).toBe(2);
    const pending = all.filter((o: any) => o.status === 'pending_approval');
    expect(pending.filter((o: any) => o.createdByName === 'Petra Poradcová')).toHaveLength(3);
    expect(pending.filter((o: any) => o.createdByName === 'Marie Manažerová')).toHaveLength(1);
  });
});
