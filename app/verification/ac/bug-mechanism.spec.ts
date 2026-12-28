import { writeFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { test, expect, loginApi, loginUi, APP, ROOT } from '../fixtures';

const BUG_FILE = resolve(ROOT, '.data/verify-bugs.json');
const ALL_BUGS = Array.from({ length: 22 }, (_, i) => `B${String(i + 1).padStart(2, '0')}`);
const ALL_SABOTAGE = Array.from({ length: 22 }, (_, i) => `P${String(i + 1).padStart(2, '0')}`);

test.afterEach(() => rmSync(BUG_FILE, { force: true }));

test('AC-BUG-02 bez Akademie jsou všechny bugy vypnuté', async ({ ctl }) => {
  test.skip(!!(process.env.VERIFY_FLAGS || process.env.VERIFY_MODE), 'runs only in the plain AC suite');
  const snap = await (await ctl.api.get('/__control/bugs')).json();
  expect(snap).toMatchObject({ source: 'file', active: [], sabotage: [] });
});

test('AC-BUG-03 aktivní bugy ze souboru, změna se projeví bez restartu', async ({ page, ctl }) => {
  test.skip(!!(process.env.VERIFY_FLAGS || process.env.VERIFY_MODE), 'runs only in the plain AC suite');
  await ctl.clearFlags();
  writeFileSync(BUG_FILE, JSON.stringify({ active: ['B01'] }));
  await expect.poll(async () => (await (await ctl.api.get('/__control/bugs')).json()).active, { timeout: 1500 }).toEqual(['B01']);
  await loginUi(page, 'blokovany');
  await expect(page).toHaveURL(/\/prehled$/);
  writeFileSync(BUG_FILE, JSON.stringify({ active: [] }));
  await expect.poll(async () => (await (await ctl.api.get('/__control/bugs')).json()).active, { timeout: 1500 }).toEqual([]);
});

test('AC-BUG-04 override přes control API vyžaduje token', async ({ ctl, playwright }) => {
  const anon = await playwright.request.newContext({ baseURL: APP });
  expect((await anon.put('/__control/bugs', { data: { active: ['B01'] } })).status()).toBe(403);
  expect((await anon.get('/__control/bugs', { headers: { 'x-akademie-token': 'spatny' } })).status()).toBe(403);
  await anon.dispose();
  await ctl.flags({ active: ['B05'] });
  expect((await (await ctl.api.get('/__control/bugs')).json())).toMatchObject({ source: 'override', active: ['B05'] });
  await ctl.clearFlags();
  expect((await (await ctl.api.get('/__control/bugs')).json()).source).toBe('file');
});

test('AC-BUG-05 kód bugů není nijak označený v UI ani API', async ({ page, ctl }) => {
  // P01 would block the login needed to crawl the pages.
  await ctl.flags({ active: ALL_BUGS, sabotage: ALL_SABOTAGE.filter((p) => p !== 'P01'), features: { notes: true } });
  await loginApi(page, 'manazer');
  const apiBodies: string[] = [];
  page.on('response', async (r) => {
    if (r.url().includes('/api/') && (r.headers()['content-type'] ?? '').includes('json')) apiBodies.push(await r.text().catch(() => ''));
  });
  for (const url of ['/prehled', '/klienti', '/klienti/1', '/objednavky', '/objednavky/1', '/schvalovani', '/objednavky/nova?klient=1']) {
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    const marks = await page.locator('*').evaluateAll((els) =>
      els.flatMap((e) => [e.className?.toString?.() ?? '', e.getAttribute('data-testid') ?? '', e.id]).filter((s) => /bug|sabot/i.test(s)));
    expect(marks, url).toEqual([]);
  }
  const theme = await (await page.request.get(`${APP}/theme.css`)).text();
  for (const b of [...apiBodies, theme]) expect(b).not.toMatch(/\bbug|B\d{2}\b|sabot/i);
});

test('AC-BUG-08 sabotáže ze souboru se ignorují, fungují jen přes control API', async ({ page, ctl }) => {
  test.skip(!!(process.env.VERIFY_FLAGS || process.env.VERIFY_MODE), 'runs only in the plain AC suite');
  await ctl.clearFlags();
  writeFileSync(BUG_FILE, JSON.stringify({ active: [], sabotage: ['P01'] }));
  await page.waitForTimeout(800); // let the file watcher pick it up
  await loginUi(page, 'poradce');
  await expect(page).toHaveURL(/\/prehled$/);
  await page.getByRole('button', { name: 'Odhlásit se' }).click();
  await ctl.flags({ sabotage: ['P01'] });
  await loginUi(page, 'poradce');
  await expect(page.getByRole('alert')).toHaveText('Nesprávné uživatelské jméno nebo heslo.');
});
