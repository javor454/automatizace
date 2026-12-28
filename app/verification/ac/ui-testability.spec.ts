import { test, expect, loginApi, loginUi, wizardToSignature, fillSavings, APP } from '../fixtures';

const PAGES = ['/prehled', '/klienti', '/klienti/novy', '/klienti/1', '/objednavky', '/objednavky/nova', '/objednavky/1'];

test('AC-TEST-01 každé pole má propojený label', async ({ page }) => {
  await loginApi(page, 'manazer');
  for (const url of [...PAGES, '/schvalovani']) {
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    const unlabeled = await page.locator('input:not([type=hidden]), select, textarea').evaluateAll((els) =>
      els.filter((el) => !(el as HTMLInputElement).labels?.length).map((el) => el.outerHTML));
    expect(unlabeled, url).toEqual([]);
  }
});

test('AC-TEST-02 tlačítka a odkazy mají přístupný název', async ({ page }) => {
  await loginApi(page, 'poradce');
  for (const url of PAGES) {
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    for (const role of ['button', 'link'] as const) {
      const all = page.getByRole(role);
      const n = await all.count();
      for (let i = 0; i < n; i++) {
        const name = await all.nth(i).evaluate((el) => (el.getAttribute('aria-label') ?? el.textContent ?? '').trim());
        expect(name.length, `${url} ${role} #${i}`).toBeGreaterThan(0);
      }
    }
  }
});

test('AC-TEST-03 tabulky jsou sémantické', async ({ page }) => {
  await loginApi(page, 'poradce');
  await page.goto('/klienti');
  const table = page.getByRole('table');
  await expect(table.getByRole('columnheader')).toHaveCount(6);
  await expect(table.getByRole('row')).toHaveCount(11);
  await expect(table.getByRole('row').nth(1).getByRole('cell')).toHaveCount(6);
});

test('AC-TEST-04 chyby mají role alert, toasty role status', async ({ page }) => {
  await loginUi(page, 'poradce', 'spatne');
  await expect(page.getByRole('alert')).toBeVisible();
  await loginUi(page, 'poradce');
  await expect(page).toHaveURL(/\/prehled$/); // navigating away earlier would abort the login request
  await page.goto('/klienti/novy');
  await page.getByRole('button', { name: 'Uložit' }).click();
  await expect(page.getByRole('alert')).toHaveText('Formulář obsahuje chyby.');
  await page.goto('/klienti/1');
  await page.getByRole('button', { name: 'Deaktivovat' }).click();
  await expect(page.getByRole('status')).toContainText('Klient byl deaktivován.');
});

test('AC-TEST-05 data-testid jen u vybraných prvků', async ({ page }) => {
  await loginApi(page, 'manazer');
  const allowed = /^(dashboard-tile-[a-z-]+|client-row|order-status)$/;
  for (const url of [...PAGES, '/schvalovani']) {
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    const ids = await page.locator('[data-testid]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')!));
    for (const id of ids) expect(id, url).toMatch(allowed);
  }
  await page.goto('/prehled');
  await expect(page.getByTestId(/dashboard-tile-/)).toHaveCount(4);
  await page.goto('/klienti');
  await expect(page.getByTestId('client-row')).toHaveCount(10);
});

test('AC-TEST-06 stejné kroky dávají stejný výsledek', async ({ page, ctl }) => {
  const snapshot = async () => {
    await loginApi(page, 'poradce');
    const clients = await (await page.request.get(`${APP}/api/clients?pageSize=100`)).json();
    const orders = await (await page.request.get(`${APP}/api/orders`)).json();
    return JSON.stringify([clients.items.map((c: any) => [c.lastName, c.rc, c.phone]), orders.items.map((o: any) => [o.number, o.status])]);
  };
  const a = await snapshot();
  await ctl.reset();
  const b = await snapshot();
  expect(a).toBe(b);
});

test('AC-TEST-07 řízená latence klientského API', async ({ page, ctl }) => {
  await loginApi(page, 'poradce');
  await ctl.latency(true);
  const t0 = Date.now();
  await page.request.get(`${APP}/api/clients`);
  const slow = Date.now() - t0;
  const t1 = Date.now();
  await page.request.get(`${APP}/api/auth/me`);
  const fast = Date.now() - t1;
  await ctl.latency(false);
  expect(slow).toBeGreaterThanOrEqual(300);
  expect(slow).toBeLessThan(1600);
  expect(fast).toBeLessThan(250);
  // Auto-waiting copes with latency on.
  await ctl.latency(true);
  await page.goto('/klienti');
  await expect(page.getByTestId('client-row')).toHaveCount(10);
  await ctl.latency(false);
});

test('AC-TEST-08 peníze s nezlomitelnou mezerou, datum d. M. yyyy', async ({ page }) => {
  await loginApi(page, 'poradce');
  await page.goto('/objednavky/nova?klient=1');
  await page.getByRole('button', { name: 'Pokračovat' }).click();
  await fillSavings(page, '300000');
  await expect(page.locator('.calc-value')).toHaveText('11\u00a0000\u00a0Kč');
  expect(await page.locator('.calc-value').textContent()).toBe('11\u00a0000\u00a0Kč');
  expect(await page.locator('.calc-value').textContent()).not.toBe('11 000 Kč');
  await page.goto('/objednavky/5');
  await expect(page.getByText(/^\d{1,2}\. \d{1,2}\. \d{4}$/).first()).toBeVisible();
});

test('AC-UI-01 bankovní vzhled: tmavě modrá, zlatá, logo Barkleys', async ({ page }) => {
  await loginApi(page, 'poradce');
  await page.goto('/prehled');
  await expect(page.locator('header')).toHaveCSS('background-color', 'rgb(11, 37, 69)');
  await expect(page.locator('header')).toContainText('Barkleys');
  await expect(page.getByRole('link', { name: 'Nový klient' })).toHaveCSS('background-color', 'rgb(201, 162, 39)');
});

test('AC-UI-02 layout: hlavička, levé menu, obsah', async ({ page }) => {
  await loginApi(page, 'poradce');
  await page.goto('/prehled');
  const header = await page.locator('header').boundingBox();
  const nav = await page.getByRole('navigation', { name: 'Hlavní menu' }).boundingBox();
  const main = await page.getByRole('main').boundingBox();
  expect(header!.y).toBe(0);
  expect(nav!.x).toBe(0);
  expect(main!.x).toBeGreaterThan(nav!.x + nav!.width - 1);
  await expect(page.locator('header').getByRole('button', { name: 'Odhlásit se' })).toBeVisible();
});

test('AC-UI-03 stavy objednávek jako barevné štítky', async ({ page }) => {
  await loginApi(page, 'poradce');
  await page.goto('/objednavky');
  const colors = new Set<string>();
  for (const s of ['Koncept', 'Ke schválení', 'Dokončeno']) {
    colors.add(await page.getByTestId('order-status').filter({ hasText: s }).first().evaluate((e) => getComputedStyle(e).backgroundColor));
  }
  expect(colors.size).toBe(3);
});

test('AC-UI-04 načítání zobrazuje spinner s rolí progressbar', async ({ page, ctl }) => {
  await loginApi(page, 'poradce');
  await ctl.latency(true);
  await page.goto('/klienti');
  await expect(page.getByRole('progressbar', { name: 'Načítání' })).toBeVisible();
  await expect(page.getByTestId('client-row').first()).toBeVisible();
  await ctl.latency(false);
});

test('AC-TECH-03 aplikace a podpis na různých originech', async ({ page }) => {
  await loginApi(page, 'poradce');
  await wizardToSignature(page, 1, (p) => fillSavings(p));
  await page.frameLocator('iframe[title="Podpisový tablet"]').getByRole('button', { name: 'Připojit tablet' }).waitFor();
  const frame = await (await page.locator('iframe[title="Podpisový tablet"]').elementHandle())!.contentFrame();
  expect(new URL(frame!.url()).origin).not.toBe(new URL(page.url()).origin);
});

test('AC-TECH-06 žádné požadavky mimo localhost', async ({ page }) => {
  const external: string[] = [];
  page.on('request', (r) => {
    const host = new URL(r.url()).hostname;
    if (!['localhost', '127.0.0.1'].includes(host) && !r.url().startsWith('data:')) external.push(r.url());
  });
  await loginUi(page, 'poradce');
  await expect(page).toHaveURL(/\/prehled$/);
  for (const url of PAGES) {
    await page.goto(url);
    await page.waitForLoadState('networkidle');
  }
  await wizardToSignature(page, 1, (p) => fillSavings(p));
  expect(external).toEqual([]);
});

test('AC-TECH-07 aplikace funguje v tomto prohlížeči', async ({ page, browserName }) => {
  await loginUi(page, 'poradce');
  await expect(page.getByText('Dobrý den, Petra')).toBeVisible();
  expect(['chromium', 'firefox', 'webkit']).toContain(browserName);
});

test('AC-TECH-08 UI je česky', async ({ page }) => {
  await page.goto('/prihlaseni');
  await expect(page.locator('html')).toHaveAttribute('lang', 'cs');
  await loginApi(page, 'manazer');
  for (const url of [...PAGES, '/schvalovani']) {
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    const text = await page.locator('body').innerText();
    expect(text, url).not.toMatch(/\b(Submit|Cancel|Loading|Save|Delete|Next|Back|Error|Login)\b/);
  }
});
