// End-to-end sniffing (AK-SNIFF-*, AK-VER-04): 22 reference tests each catch their bug.
import { test, expect } from '@playwright/test';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { api, copyInto, freshStudent, longPost, state, PROGRESS, ROOT, TESTS } from './helpers';

test.describe.configure({ mode: 'serial', timeout: 20 * 60_000 });

type Sniff = { total: number; passed: number; broken: { title: string }[]; caught: { bug: string; test: string; regression: boolean }[]; activeBugs: number };
let first: Sniff;

test.beforeAll(async () => {
  test.setTimeout(30 * 60_000);
  if (first) return;
  await freshStudent();
  await api('/api/jirka/unlock', { phase: 10 }, true);
  await api('/api/jirka/b21', { on: true }, true);
  copyInto(resolve(ROOT, 'akademie/verification/bugtests'), '.');
  // An older-phase test that also catches a newer bug → regression (AK-SNIFF-05).
  mkdirSync(join(TESTS, 'faze-02'), { recursive: true });
  writeFileSync(join(TESTS, 'faze-02/regrese.spec.ts'), `import { test, expect } from '@playwright/test';
import { login } from '../helpers';
test('druhá stránka klientů začíná Kolářem', async ({ page }) => {
  await page.request.post('/api/test/reset');
  await login(page, 'poradce', 'Petra');
  await page.goto('/klienti?page=2');
  await expect(page.getByTestId('client-row').first()).toContainText('Kolář');
});
`);
  // A test broken on its own (wrong expectation) must not catch anything (AK-SNIFF-02).
  writeFileSync(join(TESTS, 'faze-02/rozbity.spec.ts'), `import { test, expect } from '@playwright/test';
test('rozbitý test', async ({ page }) => {
  await page.goto('/prihlaseni');
  await expect(page.getByRole('heading', { name: 'Neexistující nadpis' })).toBeVisible({ timeout: 1000 });
});
`);
  first = await longPost<Sniff>('/api/sniff', {});
});

test('AK-SNIFF-01 čmuchání spustí všechny testy s aktivními bugy', async () => {
  expect(first.activeBugs).toBe(22);
  expect(first.total).toBe(24);
});

test('AK-SNIFF-02 test padající i bez bugů je rozbitý a nic nechytí', async () => {
  expect(first.broken.map((b) => b.title)).toEqual(['rozbitý test']);
  expect(first.caught.some((c) => c.test === 'rozbitý test')).toBe(false);
});

test('AK-SNIFF-03 každý bug je přiřazený testu, se kterým selže', async () => {
  expect(first.caught.map((c) => c.bug).sort()).toEqual(Array.from({ length: 22 }, (_, i) => `B${String(i + 1).padStart(2, '0')}`));
});

test('AK-VER-04 referenční testy chytí všech 22 bugů a bugy zmizí z bugs.json', async () => {
  const bugs = JSON.parse(readFileSync(join(PROGRESS, 'bugs.json'), 'utf8'));
  expect(bugs.active).toEqual([]);
});

test('AK-SNIFF-04 chycení: XP, Bugdex a oprava', async () => {
  const s = await state();
  expect(s.bugdex.filter((b: { state: string }) => b.state === 'caught')).toHaveLength(22);
  expect(s.xp).toBeGreaterThanOrEqual(22 * 100);
});

test('AK-SNIFF-05 starší test, který chytí nový bug, dá odznak Regrese', async () => {
  const b05 = first.caught.find((c) => c.bug === 'B05')!;
  expect(b05.test).toBe('druhá stránka klientů začíná Kolářem');
  expect(b05.regression).toBe(true);
  expect((await state()).badges.map((b: { id: string }) => b.id)).toContain('regrese');
});

test('AK-SNIFF-06 souhrn běhu a další běh je zelený', async () => {
  expect(first.passed).toBe(0);
  const second = await longPost<Sniff>('/api/sniff', {});
  expect(second.caught).toEqual([]);
  expect(second.passed).toBe(23);
  expect(second.broken).toHaveLength(1);
});
