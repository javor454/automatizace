import { test, expect, loginApi, loginUi, APP } from '../fixtures';

test.describe('Přihlášení', () => {
  test('AC-AUTH-01 přihlašovací formulář má pole a tlačítko', async ({ page }) => {
    await page.goto('/prihlaseni');
    await expect(page.getByLabel('Uživatelské jméno')).toBeVisible();
    await expect(page.getByLabel('Heslo')).toHaveAttribute('type', 'password');
    await expect(page.getByRole('button', { name: 'Přihlásit se' })).toBeVisible();
  });

  test('AC-AUTH-02 rámeček testovacích účtů s heslem a poznámkou u blokovaného', async ({ page }) => {
    await page.goto('/prihlaseni');
    const box = page.getByRole('complementary', { name: 'Testovací účty' });
    await expect(box).toContainText('Barkleys123!');
    for (const login of ['poradce', 'poradce.brno', 'manazer', 'manazer.brno', 'admin', 'blokovany']) {
      await expect(box.getByRole('cell', { name: login, exact: true })).toBeVisible();
    }
    await expect(box.getByRole('row').filter({ hasText: 'blokovany' })).toContainText('nesmí se přihlásit');
  });

  test('AC-AUTH-03 úspěšné přihlášení vede na přehled s pozdravem a rolí', async ({ page }) => {
    await loginUi(page, 'poradce');
    await expect(page).toHaveURL(/\/prehled$/);
    await expect(page.getByText('Dobrý den, Petra')).toBeVisible();
    await expect(page.getByText('Poradce · Praha')).toBeVisible();
  });

  test('AC-AUTH-04 špatné heslo i jméno dávají stejnou obecnou hlášku', async ({ page }) => {
    await loginUi(page, 'poradce', 'spatne');
    await expect(page.getByRole('alert')).toHaveText('Nesprávné uživatelské jméno nebo heslo.');
    await loginUi(page, 'neexistuje', 'Barkleys123!');
    await expect(page.getByRole('alert')).toHaveText('Nesprávné uživatelské jméno nebo heslo.');
  });

  test('AC-AUTH-05 prázdná pole zobrazí hlášky a neodešlou požadavek', async ({ page }) => {
    await page.goto('/prihlaseni');
    let sent = false;
    page.on('request', (r) => { if (r.url().includes('/api/auth/login')) sent = true; });
    await page.getByRole('button', { name: 'Přihlásit se' }).click();
    await expect(page.getByText('Vyplňte uživatelské jméno.')).toBeVisible();
    await expect(page.getByText('Vyplňte heslo.')).toBeVisible();
    expect(sent).toBe(false);
  });

  test('AC-AUTH-06 zablokovaný účet se nepřihlásí', async ({ page }) => {
    await loginUi(page, 'blokovany');
    await expect(page.getByRole('alert')).toHaveText('Účet je zablokovaný. Kontaktujte administrátora.');
    await expect(page).toHaveURL(/\/prihlaseni$/);
  });

  test('AC-AUTH-07 jméno nerozlišuje velikost písmen, heslo ano', async ({ page }) => {
    await loginUi(page, 'PORADCE');
    await expect(page).toHaveURL(/\/prehled$/);
    await page.getByRole('button', { name: 'Odhlásit se' }).click();
    await loginUi(page, 'poradce', 'barkleys123!');
    await expect(page.getByRole('alert')).toHaveText('Nesprávné uživatelské jméno nebo heslo.');
  });

  test('AC-AUTH-08 odhlášení ukončí session', async ({ page }) => {
    await loginUi(page, 'poradce');
    await page.getByRole('button', { name: 'Odhlásit se' }).click();
    await expect(page).toHaveURL(/\/prihlaseni$/);
    await page.goto('/klienti');
    await expect(page).toHaveURL(/\/prihlaseni$/);
    expect((await page.request.get(`${APP}/api/auth/me`)).status()).toBe(401);
  });

  test('AC-AUTH-09 session je HTTP-only cookie a přežije storageState', async ({ page, browser }) => {
    await loginUi(page, 'poradce');
    await expect(page).toHaveURL(/\/prehled$/);
    const cookies = await page.context().cookies();
    const session = cookies.find((c) => c.name === 'barkleys_session');
    expect(session?.httpOnly).toBe(true);
    const state = await page.context().storageState();
    const ctx = await browser.newContext({ storageState: state, baseURL: APP });
    const p2 = await ctx.newPage();
    await p2.goto('/klienti');
    await expect(p2.getByRole('heading', { name: 'Klienti' })).toBeVisible();
    await ctx.close();
  });
});

test.describe('Role a oprávnění', () => {
  test('AC-ROLE-01 poradce vidí a edituje jen klienty své pobočky', async ({ page }) => {
    await loginApi(page, 'poradce');
    const list = await (await page.request.get(`${APP}/api/clients?pageSize=100`)).json();
    expect(list.total).toBe(27);
    expect(list.items.every((c: any) => c.branch === 'praha')).toBe(true);
    const brno = await (await page.request.get(`${APP}/api/clients?q=Kovář`)).json();
    expect(brno.total).toBe(0);
  });

  test('AC-ROLE-02 manažer schvaluje objednávky své pobočky', async ({ page }) => {
    await loginApi(page, 'manazer');
    const approvals = await (await page.request.get(`${APP}/api/approvals`)).json();
    expect(approvals.items.length).toBe(4);
    const foreign = approvals.items.find((o: any) => o.createdByName === 'Petra Poradcová');
    const res = await page.request.post(`${APP}/api/orders/${foreign.id}/approve`);
    expect(res.ok()).toBeTruthy();
  });

  test('AC-ROLE-03 admin nevidí klienty ani objednávky', async ({ page }) => {
    await loginApi(page, 'admin');
    expect((await page.request.get(`${APP}/api/clients`)).status()).toBe(403);
    expect((await page.request.get(`${APP}/api/orders`)).status()).toBe(403);
    expect((await page.request.get(`${APP}/api/users`)).status()).toBe(200);
  });

  test('AC-ROLE-04 navigace odpovídá roli', async ({ page }) => {
    const menus: Record<string, string[]> = {
      poradce: ['Přehled', 'Klienti', 'Objednávky'],
      manazer: ['Přehled', 'Klienti', 'Objednávky', 'Ke schválení'],
      admin: ['Přehled', 'Uživatelé'],
    };
    for (const [login, items] of Object.entries(menus)) {
      await page.context().clearCookies();
      await loginApi(page, login);
      await page.goto('/prehled');
      await expect(page.getByRole('navigation', { name: 'Hlavní menu' }).getByRole('link')).toHaveText(items);
    }
  });

  test('AC-ROLE-05 stránka mimo oprávnění ukáže Přístup odepřen', async ({ page }) => {
    await loginApi(page, 'poradce');
    for (const url of ['/schvalovani', '/uzivatele']) {
      await page.goto(url);
      await expect(page.getByRole('heading', { name: 'Přístup odepřen' })).toBeVisible();
    }
    expect((await page.request.get(`${APP}/api/approvals`)).status()).toBe(403);
    expect((await page.request.get(`${APP}/api/users`)).status()).toBe(403);
    await page.context().clearCookies();
    await loginApi(page, 'admin');
    await page.goto('/klienti');
    await expect(page.getByRole('heading', { name: 'Přístup odepřen' })).toBeVisible();
  });

  test('AC-ROLE-06 záznam jiné pobočky přes URL je odepřen', async ({ page }) => {
    await loginApi(page, 'poradce.brno');
    const brnoClient = (await (await page.request.get(`${APP}/api/clients?q=Kovář`)).json()).items[0];
    await page.context().clearCookies();
    await loginApi(page, 'poradce');
    await page.goto(`/klienti/${brnoClient.id}`);
    await expect(page.getByRole('heading', { name: 'Přístup odepřen' })).toBeVisible();
    expect((await page.request.get(`${APP}/api/clients/${brnoClient.id}`)).status()).toBe(403);
    await page.context().clearCookies();
    await loginApi(page, 'poradce.brno');
    await page.goto('/objednavky/1');
    await expect(page.getByRole('heading', { name: 'Přístup odepřen' })).toBeVisible();
    expect((await page.request.get(`${APP}/api/orders/1`)).status()).toBe(403);
  });

  test('AC-ROLE-07 nepřihlášený je přesměrován na přihlášení, API vrací 401', async ({ page }) => {
    for (const url of ['/prehled', '/klienti', '/objednavky/nova', '/uzivatele']) {
      await page.goto(url);
      await expect(page).toHaveURL(/\/prihlaseni$/);
    }
    expect((await page.request.get(`${APP}/api/clients`)).status()).toBe(401);
  });
});

test.describe('Přehled', () => {
  test('AC-DASH-01 dlaždice poradce a manažera', async ({ page }) => {
    await loginApi(page, 'poradce');
    await page.goto('/prehled');
    await expect(page.getByTestId('dashboard-tile-my-clients')).toContainText('27');
    await expect(page.getByTestId('dashboard-tile-my-clients')).toContainText('Moji klienti');
    await expect(page.getByTestId('dashboard-tile-drafts')).toContainText('2');
    await expect(page.getByTestId('dashboard-tile-completed-month')).toContainText('Dokončené tento měsíc');
    await expect(page.getByTestId('dashboard-tile-pending-approval')).toHaveCount(0);
    await page.context().clearCookies();
    await loginApi(page, 'manazer');
    await page.goto('/prehled');
    await expect(page.getByTestId('dashboard-tile-pending-approval')).toContainText('4');
  });

  test('AC-DASH-02 dlaždice admina', async ({ page }) => {
    await loginApi(page, 'admin');
    await page.goto('/prehled');
    await expect(page.getByTestId('dashboard-tile-active-users')).toContainText('5');
    await expect(page.getByTestId('dashboard-tile-blocked-users')).toContainText('1');
  });

  test('AC-DASH-03 klik na dlaždici vede na filtrovaný seznam', async ({ page }) => {
    await loginApi(page, 'poradce');
    await page.goto('/prehled');
    await page.getByTestId('dashboard-tile-drafts').click();
    await expect(page).toHaveURL(/\/objednavky\?stav=draft$/);
    await expect(page.getByLabel('Stav')).toHaveValue('draft');
    await expect(page.getByTestId('order-status')).toHaveText(['Koncept', 'Koncept']);
  });

  test('AC-DASH-04 přehled ukazuje dnešní datum', async ({ page }) => {
    await loginApi(page, 'poradce');
    await page.goto('/prehled');
    const d = new Date();
    await expect(page.getByText(`Dnes je ${d.getDate()}. ${d.getMonth() + 1}. ${d.getFullYear()}`)).toBeVisible();
  });
});
