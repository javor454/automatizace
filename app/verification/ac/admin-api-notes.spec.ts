import { test, expect, loginApi, createClientApi, createOrderApi, submitAndSignApi, validClient, APP, SIGN } from '../fixtures';

test.describe('Administrace uživatelů', () => {
  test.beforeEach(async ({ page }) => {
    await loginApi(page, 'admin');
  });

  test('AC-ADM-01 tabulka uživatelů', async ({ page }) => {
    await page.goto('/uzivatele');
    await expect(page.getByRole('columnheader')).toHaveText(['Jméno', 'Login', 'Role', 'Pobočka', 'Stav', 'Akce']);
    await expect(page.getByRole('row')).toHaveCount(7);
    await expect(page.getByRole('row').filter({ hasText: 'blokovany' })).toContainText('Zablokovaný');
  });

  test('AC-ADM-02 nový uživatel s validací loginu, admin bez pobočky', async ({ page }) => {
    await page.goto('/uzivatele/novy');
    await page.getByLabel('Jméno').fill('Nela');
    await page.getByLabel('Příjmení').fill('Nováčková');
    await page.getByLabel('Login').fill('Nela_N');
    await page.getByRole('button', { name: 'Uložit' }).click();
    await expect(page.getByText('Login smí obsahovat jen malá písmena, číslice a tečku.')).toBeVisible();
    await page.getByLabel('Login').fill('poradce');
    await page.getByRole('button', { name: 'Uložit' }).click();
    await expect(page.getByText('Tento login už existuje.')).toBeVisible();
    await page.getByLabel('Login').fill('nela.n');
    await page.getByLabel('Role').selectOption({ label: 'Admin' });
    await expect(page.getByLabel('Pobočka')).toHaveCount(0);
    await page.getByLabel('Role').selectOption({ label: 'Poradce' });
    await page.getByLabel('Pobočka').selectOption({ label: 'Brno' });
    await page.getByRole('button', { name: 'Uložit' }).click();
    await expect(page.getByRole('status')).toContainText('Uživatel nela.n byl vytvořen.');
    await expect(page.getByRole('row').filter({ hasText: 'nela.n' })).toContainText('Brno');
    const login = await page.request.post(`${APP}/api/auth/login`, { data: { login: 'nela.n', password: 'Barkleys123!' } });
    expect(login.ok()).toBeTruthy();
  });

  test('AC-ADM-03 úprava role a pobočky', async ({ page }) => {
    await page.goto('/uzivatele');
    await page.getByRole('row').filter({ hasText: 'poradce.brno' }).getByRole('link', { name: 'Upravit' }).click();
    await page.getByLabel('Role').selectOption({ label: 'Manažer' });
    await page.getByLabel('Pobočka').selectOption({ label: 'Praha' });
    await page.getByRole('button', { name: 'Uložit' }).click();
    await expect(page.getByRole('row').filter({ hasText: 'poradce.brno' })).toContainText('Manažer');
    await expect(page.getByRole('row').filter({ hasText: 'poradce.brno' })).toContainText('Praha');
  });

  test('AC-ADM-04 blokování a odblokování, sám sebe ne', async ({ page }) => {
    await page.goto('/uzivatele');
    const row = page.getByRole('row').filter({ hasText: 'manazer.brno' });
    await row.getByRole('button', { name: 'Zablokovat' }).click();
    await expect(row).toContainText('Zablokovaný');
    await row.getByRole('button', { name: 'Odblokovat' }).click();
    await expect(row).toContainText('Aktivní');
    await expect(page.getByRole('row').filter({ hasText: 'Adam Administrátor' }).getByRole('button')).toHaveCount(0);
    const me = (await (await page.request.get(`${APP}/api/auth/me`)).json()).user;
    expect((await page.request.post(`${APP}/api/users/${me.id}/block`)).status()).toBe(400);
  });

  test('AC-ADM-05 matice oprávnění', async ({ page }) => {
    await page.goto('/uzivatele');
    await page.getByRole('link', { name: 'Matice oprávnění' }).click();
    await expect(page.getByRole('columnheader')).toHaveText(['Oprávnění', 'Poradce', 'Manažer', 'Admin']);
    const approve = page.getByRole('row').filter({ hasText: 'Schvalování objednávek' });
    await expect(approve.getByRole('cell')).toHaveText(['—', '✓', '—']);
  });
});

test.describe('REST API', () => {
  test('AC-API-01 login, logout, me', async ({ page }) => {
    expect((await page.request.get(`${APP}/api/auth/me`)).status()).toBe(401);
    const bad = await page.request.post(`${APP}/api/auth/login`, { data: { login: 'poradce', password: 'x' } });
    expect(bad.status()).toBe(401);
    expect((await bad.json()).error).toMatchObject({ code: 'INVALID_CREDENTIALS', message: 'Nesprávné uživatelské jméno nebo heslo.' });
    await loginApi(page, 'poradce');
    const me = await (await page.request.get(`${APP}/api/auth/me`)).json();
    expect(me.user.login).toBe('poradce');
    expect(me.permissions).toContain('clients.write');
    await page.request.post(`${APP}/api/auth/logout`);
    expect((await page.request.get(`${APP}/api/auth/me`)).status()).toBe(401);
  });

  test('AC-API-02 klienti: seznam, založení, detail, úprava, (de)aktivace, podřízené zdroje', async ({ page }) => {
    await loginApi(page, 'poradce');
    const list = await (await page.request.get(`${APP}/api/clients?q=nov&page=1&pageSize=5`)).json();
    expect(list).toMatchObject({ page: 1, pageSize: 5 });
    const c = await createClientApi(page);
    const put = await page.request.put(`${APP}/api/clients/${c.id}`, { data: { ...validClient(), city: 'Beroun' } });
    expect((await put.json()).client.city).toBe('Beroun');
    expect((await (await page.request.post(`${APP}/api/clients/${c.id}/deactivate`)).json()).client.status).toBe('inactive');
    expect((await (await page.request.get(`${APP}/api/clients/${c.id}/eligibility`)).json()).eligible).toBe(false);
    expect((await (await page.request.post(`${APP}/api/clients/${c.id}/activate`)).json()).client.status).toBe('active');
    expect((await (await page.request.get(`${APP}/api/clients/${c.id}/orders`)).json()).items).toEqual([]);
    expect((await (await page.request.get(`${APP}/api/clients/${c.id}/documents`)).json()).items).toEqual([]);
    expect((await page.request.get(`${APP}/api/clients/99999`)).status()).toBe(404);
  });

  test('AC-API-03 objednávky: quote, CRUD, submit, sign, approve, reject, cancel, approvals', async ({ page }) => {
    await loginApi(page, 'poradce');
    const c = await createClientApi(page);
    const q = await page.request.post(`${APP}/api/orders/quote`, { data: { product: 'credit_card', params: { limit: 100000, income: 50000 } } });
    expect((await q.json()).requiresApproval).toBe(true);
    const o = await createOrderApi(page, c.id, 'credit_card', { limit: 100000, income: 50000 });
    const put = await page.request.put(`${APP}/api/orders/${o.id}`, { data: { product: 'credit_card', params: { limit: 90000, income: 50000 } } });
    expect((await put.json()).order.params.limit).toBe(90000);
    const signed = await submitAndSignApi(page, o.id);
    expect(signed.status).toBe('pending_approval');
    const toCancel = await createOrderApi(page, c.id, 'savings_account', { deposit: 1 });
    expect((await (await page.request.post(`${APP}/api/orders/${toCancel.id}/cancel`)).json()).order.status).toBe('cancelled');
    await page.context().clearCookies();
    await loginApi(page, 'manazer');
    const approvals = (await (await page.request.get(`${APP}/api/approvals`)).json()).items;
    expect(approvals.some((a: any) => a.id === o.id)).toBe(true);
    expect((await page.request.post(`${APP}/api/orders/${o.id}/reject`, { data: { reason: 'kratke' } })).status()).toBe(400);
    expect((await (await page.request.post(`${APP}/api/orders/${o.id}/approve`)).json()).order.status).toBe('completed');
    const other = approvals.find((a: any) => a.id !== o.id && a.canApprove);
    const rej = await page.request.post(`${APP}/api/orders/${other.id}/reject`, { data: { reason: 'Nedostatečný příjem.' } });
    expect((await rej.json()).order.status).toBe('rejected');
  });

  test('AC-API-04 produkty a kalkulačka úroku', async ({ page }) => {
    await loginApi(page, 'poradce');
    const products = (await (await page.request.get(`${APP}/api/products`)).json()).items;
    expect(products.map((p: any) => p.id)).toEqual(['current_account', 'savings_account', 'credit_card']);
    expect((await (await page.request.post(`${APP}/api/products/savings/interest`, { data: { amount: 300000 } })).json()).interest).toBe(11000);
  });

  test('AC-API-05 dokument ke stažení', async ({ page }) => {
    await loginApi(page, 'poradce');
    const docs = (await (await page.request.get(`${APP}/api/clients/4/documents`)).json()).items;
    const res = await page.request.get(`${APP}/api/documents/${docs[0].id}`);
    expect(res.headers()['content-disposition']).toBe(`attachment; filename="${docs[0].filename}"`);
  });

  test('AC-API-06 uživatelé přes API', async ({ page }) => {
    await loginApi(page, 'admin');
    const created = await page.request.post(`${APP}/api/users`, { data: { firstName: 'A', lastName: 'B', login: 'api.user', role: 'advisor', branch: 'praha' } });
    expect(created.status()).toBe(201);
    const id = (await created.json()).user.id;
    expect((await (await page.request.put(`${APP}/api/users/${id}`, { data: { role: 'manager', branch: 'brno' } })).json()).user.role).toBe('manager');
    expect((await (await page.request.post(`${APP}/api/users/${id}/block`)).json()).user.status).toBe('blocked');
    expect((await (await page.request.post(`${APP}/api/users/${id}/unblock`)).json()).user.status).toBe('active');
    expect((await (await page.request.get(`${APP}/api/users`)).json()).items.length).toBe(7);
  });

  test('AC-API-07 reset dat bez autentizace', async ({ page }) => {
    await loginApi(page, 'poradce');
    await createClientApi(page);
    expect((await (await page.request.get(`${APP}/api/clients`)).json()).total).toBe(28);
    const res = await page.request.post(`${APP}/api/test/reset`);
    expect(res.ok()).toBeTruthy();
    await loginApi(page, 'poradce');
    expect((await (await page.request.get(`${APP}/api/clients`)).json()).total).toBe(27);
  });

  test('AC-API-08 odpovědi nikdy neobsahují hesla ani hashe', async ({ page }) => {
    await loginApi(page, 'manazer');
    const bodies = [
      await (await page.request.get(`${APP}/api/auth/me`)).text(),
      await (await page.request.get(`${APP}/api/orders/1`)).text(),
      await (await page.request.get(`${APP}/api/approvals`)).text(),
    ];
    await page.context().clearCookies();
    await loginApi(page, 'admin');
    bodies.push(await (await page.request.get(`${APP}/api/users`)).text());
    for (const b of bodies) expect(b).not.toMatch(/password|hash|scrypt/i);
    const user = (await (await page.request.get(`${APP}/api/users`)).json()).items[0];
    expect(Object.keys(user).sort()).toEqual(['branch', 'firstName', 'id', 'lastName', 'login', 'role', 'status']);
  });

  test('AC-API-09 API vynucuje oprávnění a validace jako UI', async ({ page }) => {
    await loginApi(page, 'poradce');
    expect((await page.request.post(`${APP}/api/clients`, { data: validClient({ rc: '900101/1235' }) })).status()).toBe(400);
    expect((await page.request.post(`${APP}/api/orders/1/approve`)).status()).toBe(403);
    expect((await page.request.post(`${APP}/api/users`, { data: {} })).status()).toBe(403);
    const sig = await (await page.request.post(`${SIGN}/api/signatures`, { data: { orderId: 9 } })).json();
    expect((await page.request.post(`${APP}/api/orders/9/sign`, { data: { signatureId: sig.signatureId } })).status()).toBe(400);
  });
});

test.describe('Poznámky ke klientovi', () => {
  test.beforeEach(async ({ page, ctl }) => {
    await ctl.withEnvFlags({ features: { notes: true } });
    await loginApi(page, 'poradce');
  });

  test('AC-NOTE-01 záložka Poznámky s počítadlem znaků', async ({ page }) => {
    await page.goto('/klienti/1');
    await page.getByRole('tab', { name: 'Poznámky' }).click();
    await page.getByLabel('Nová poznámka').fill('Ahoj');
    await expect(page.getByText('4/500')).toBeVisible();
    await page.getByLabel('Nová poznámka').fill('x'.repeat(501));
    await page.getByRole('button', { name: 'Přidat poznámku' }).click();
    await expect(page.getByText('Poznámka může mít nejvýš 500 znaků.')).toBeVisible();
    await page.getByLabel('Nová poznámka').fill('');
    await page.getByRole('button', { name: 'Přidat poznámku' }).click();
    await expect(page.getByText('Toto pole je povinné.')).toBeVisible();
  });

  test('AC-NOTE-02 poznámky od nejnovější s autorem a časem', async ({ page }) => {
    await page.goto('/klienti/1');
    await page.getByRole('tab', { name: 'Poznámky' }).click();
    for (const t of ['První poznámka', 'Druhá poznámka']) {
      await page.getByLabel('Nová poznámka').fill(t);
      await page.getByRole('button', { name: 'Přidat poznámku' }).click();
      await expect(page.getByRole('list', { name: 'Poznámky' }).getByText(t)).toBeVisible();
    }
    const items = page.getByRole('list', { name: 'Poznámky' }).getByRole('listitem');
    await expect(items.first()).toContainText('Druhá poznámka');
    await expect(items.first()).toContainText('Petra Poradcová');
  });

  test('AC-NOTE-03 autor smaže svou poznámku, cizí ne', async ({ page }) => {
    await page.request.post(`${APP}/api/clients/1/notes`, { data: { text: 'Moje' } });
    await page.context().clearCookies();
    await loginApi(page, 'manazer');
    await page.request.post(`${APP}/api/clients/1/notes`, { data: { text: 'Manažerova' } });
    await page.context().clearCookies();
    await loginApi(page, 'poradce');
    await page.goto('/klienti/1');
    await page.getByRole('tab', { name: 'Poznámky' }).click();
    const list = page.getByRole('list', { name: 'Poznámky' });
    await expect(list.getByRole('listitem').filter({ hasText: 'Manažerova' }).getByRole('button', { name: 'Smazat' })).toHaveCount(0);
    await list.getByRole('listitem').filter({ hasText: 'Moje' }).getByRole('button', { name: 'Smazat' }).click();
    await page.getByRole('button', { name: 'Ano, smazat' }).click();
    await expect(list.getByText('Moje')).toHaveCount(0);
  });

  test('AC-NOTE-04 API poznámek', async ({ page }) => {
    const created = await page.request.post(`${APP}/api/clients/1/notes`, { data: { text: 'API' } });
    expect(created.status()).toBe(201);
    const id = (await created.json()).note.id;
    expect((await (await page.request.get(`${APP}/api/clients/1/notes`)).json()).items[0].text).toBe('API');
    await page.context().clearCookies();
    await loginApi(page, 'manazer');
    expect((await page.request.delete(`${APP}/api/notes/${id}`)).status()).toBe(403);
    await page.context().clearCookies();
    await loginApi(page, 'poradce');
    expect((await page.request.delete(`${APP}/api/notes/${id}`)).ok()).toBeTruthy();
  });
});
