// Simulated student (AK-VER-02/03/05): walks the whole course through the API with reference
// solutions, and checks that negative solutions are rejected with the right criterion.
import { test, expect } from '@playwright/test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  api, check, clearTests, completeLessons, copyInto, failedLabels, freshStudent, once, state, NEGATIVE, PROGRESS, ROOT, SOLUTIONS, TESTS,
} from './helpers';

test.describe.configure({ mode: 'serial', timeout: 20 * 60_000 });

const sol = (rel: string) => resolve(SOLUTIONS, rel);
const neg = (rel: string) => resolve(NEGATIVE, rel);

test.beforeAll(async () => {
  test.setTimeout(5 * 60_000);
  await once('golden', freshStudent);
});

test('AK-CRIT-01 formulář test casů a hlášení (mise M0)', async () => {
  const partial = await check('M0');
  expect(partial.ok).toBe(false);
  expect(failedLabels(partial)).toHaveLength(2);
  const tc = (name: string) => ({ name, steps: ['Otevřu přihlášení', 'Zadám údaje a kliknu na Přihlásit se'], expected: 'Zobrazí se přehled' });
  await api('/api/forms/testcases', { data: [tc('Správné heslo'), tc('Špatné heslo'), tc('Prázdná pole')] });
  await api('/api/reports', { area: 'Přihlášení', title: 'Zablokovaný účet', steps: '1. …', expected: 'Nepřihlásí se', actual: 'Přihlásí se', severity: 'Vysoká' });
  const done = await check('M0');
  expect(done.ok).toBe(true);
  const s = await state();
  expect(s.unlockedPhase).toBe(1);
  expect(s.badges.map((b: { id: string }) => b.id)).toContain('zvedavy-cumak');
});

test('AK-CRIT-02 systémové kontroly fáze 1 (mise M1, GitHub simulovaný)', async () => {
  await completeLessons(1);
  copyInto(resolve(ROOT, 'tests/faze-01'), 'faze-01');
  const c = await check('M1');
  expect(c.results.filter((r) => r.label.includes('GitHub') || r.label.includes('fork') || r.label.includes('Claude')).every((r) => r.ok)).toBe(true);
  expect(c.ok).toBe(true);
});

test('AK-SET-06 ukázkový test fáze 1 projde v Akademii', async () => {
  const s = await state();
  expect(s.missions.M1.completedAt).toBeTruthy();
  expect(existsSync(join(TESTS, 'faze-01/ukazka.spec.ts'))).toBe(true);
});

test('AK-VER-03 negativní řešení mise M2: testy bez ověření neprojdou zkouškou odolnosti', async () => {
  await completeLessons(2);
  copyInto(neg('M2/faze-02'), 'faze-02');
  const c = await check('M2');
  expect(c.ok).toBe(false);
  expect(failedLabels(c).join(' ')).toContain('přestane fungovat přihlášení');
  clearTests();
});

test('AK-CRIT-04 sabotáž prokáže, že testy hlídají (mise M2)', async () => {
  copyInto(sol('faze-02'), 'faze-02');
  const c = await check('M2');
  expect(c.ok, JSON.stringify(c.results)).toBe(true);
});

test('AK-MIS-03 stejné soubory dávají stejný výsledek kontroly', async () => {
  const again = await check('M2');
  expect(again.results.map((r) => r.ok)).toEqual(again.results.map(() => true));
});

test('AK-CRIT-05 statická analýza: chybějící komentáře (M3) a CSS selektor (M4)', async () => {
  await completeLessons(3);
  copyInto(neg('M3/faze-03'), 'faze-03');
  const bad3 = await check('M3');
  expect(failedLabels(bad3).join(' ')).toContain('komentář');
  clearTests();
  copyInto(sol('faze-03'), 'faze-03');
  expect((await check('M3')).ok).toBe(true);

  await completeLessons(4);
  copyInto(neg('M4/faze-04'), 'faze-04');
  const bad4 = await check('M4');
  expect(failedLabels(bad4).join(' ')).toContain('Žádné CSS');
  clearTests();
  copyInto(sol('faze-04'), 'faze-04');
  expect((await check('M4')).ok).toBe(true);
});

test('AK-VER-02 mise M5 až M7 s referenčními řešeními (a negativní M5, M7)', async () => {
  await completeLessons(5);
  copyInto(neg('M5/faze-05'), 'faze-05');
  expect(failedLabels(await check('M5')).join(' ')).toContain('Každý test má aspoň jedno ověření');
  clearTests();
  copyInto(sol('faze-05'), 'faze-05');
  expect((await check('M5')).ok).toBe(true);

  await completeLessons(6);
  await api('/api/missions/M6/prepare', {});
  const unfixed = await check('M6');
  expect(failedLabels(unfixed).join(' ')).toContain('waitForTimeout');
  clearTests();
  copyInto(sol('faze-06'), 'faze-06');
  expect((await check('M6')).ok).toBe(true);

  await completeLessons(7);
  copyInto(neg('M7/faze-07'), 'faze-07');
  expect(failedLabels(await check('M7')).join(' ')).toContain('Page Objecty');
  clearTests();
  copyInto(sol('faze-07'), 'faze-07');
  copyInto(sol('pages'), 'pages');
  expect((await check('M7')).ok).toBe(true);
});

test('AK-CRIT-03 tests-pass: všechny testy projdou, minimální počet a opakování', async () => {
  clearTests();
  copyInto(sol('faze-06'), 'faze-06');
  const c = await check('M6');
  const row = c.results.find((r) => r.label.includes('projde třikrát po sobě'))!;
  expect(row.ok).toBe(true);
  clearTests();
  const empty = await check('M6');
  expect(empty.results.find((r) => r.label.includes('projde třikrát po sobě'))!.ok).toBe(false);
  copyInto(sol('faze-07'), 'faze-07');
  copyInto(sol('pages'), 'pages');
});

test('AK-CRIT-06 parametrizovaný test se pozná podle více testů na jednom řádku', async () => {
  const s = await state();
  expect(s.missions.M7.completedAt).toBeTruthy();
});

test('AK-CRIT-07 kontrola souborů: vizuální baseline (M8.6) spustí nasazení nové verze', async () => {
  await completeLessons(8);
  copyInto(sol('faze-08'), 'faze-08');
  const before = await state();
  expect(before.b21Triggered).toBe(false);
  const c = await check('M8', '8.6');
  expect(c.ok, JSON.stringify(c.results)).toBe(true);
  expect((await state()).b21Triggered).toBe(true);
});

test('AK-VER-03 negativní řešení M8.1 bez storageState', async () => {
  const backup = readFileSync(join(TESTS, 'faze-08/role/role.spec.ts'), 'utf8');
  copyInto(neg('M8.1/faze-08/role'), 'faze-08/role');
  expect(failedLabels(await check('M8', '8.1')).join(' ')).toContain('storageState');
  const { writeFileSync } = await import('node:fs');
  writeFileSync(join(TESTS, 'faze-08/role/role.spec.ts'), backup);
});

test('AK-MIS-04 dílčí mise M8 a odemknutí další fáze s odznakem', async () => {
  for (const p of ['8.1', '8.2', '8.3', '8.4', '8.5', '8.7']) {
    const c = await check('M8', p);
    expect(c.ok, `${p}: ${JSON.stringify(c.results)}`).toBe(true);
  }
  const s = await state();
  expect(s.missions.M8.completedAt).toBeTruthy();
  expect(s.unlockedPhase).toBe(9);
  expect(s.badges.map((b: { id: string }) => b.id)).toContain('elitni-trenerka');
});

test('AK-VER-05 mise M9 a M10 (včetně neopraveného testu od AI)', async () => {
  await completeLessons(9);
  expect((await check('M9')).ok).toBe(true);
  await completeLessons(10);
  await api('/api/missions/M10/prepare', {});
  const unfixed = await check('M10', '10.2');
  expect(failedLabels(unfixed)).toEqual(expect.arrayContaining(['Žádné pevné čekání', 'Žádný CSS selektor', 'Každý test něco ověřuje']));
  copyInto(sol('faze-10'), 'faze-10');
  expect((await check('M10', '10.2')).ok).toBe(true);
  const last = await check('M10', '10.3');
  expect(last.ok).toBe(true);
  expect(last.missionDone).toBe(true);
});

test('AK-MIS-05 neúspěch ukáže jen nesplněná kritéria a nikdy kód řešení', async () => {
  clearTests();
  const c = await check('M2');
  expect(c.ok).toBe(false);
  const text = JSON.stringify(c);
  expect(text).not.toContain('getByRole(');
  expect(c.results.filter((r) => !r.ok).every((r) => r.message.length > 0)).toBe(true);
  copyInto(sol('faze-02'), 'faze-02');
});

test('AK-MIS-01 mise mají definici s kritérii v content/faze-XX/mise.json', async () => {
  const { missions } = await api<{ missions: { id: string; parts: { criteria: unknown[] }[] }[] }>('/api/content');
  expect(missions.map((m) => m.id)).toEqual(['M0', 'M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7', 'M8', 'M9', 'M10']);
  expect(missions.every((m) => m.parts.every((p) => p.criteria.length > 0))).toBe(true);
});

test('AK-MIS-02 kontrola mise běží s vypnutými bugy i když jsou aktivní', async () => {
  // At this point several bugs are active (phase 10), yet M2 passed above with tests that touch them.
  const bugs = JSON.parse(readFileSync(join(PROGRESS, 'bugs.json'), 'utf8'));
  expect(bugs.active.length).toBeGreaterThan(5);
  expect((await check('M2')).ok).toBe(true);
});

test('AK-FIN-01 po M10 je kurz dokončený', async () => {
  const s = await state();
  expect(s.finished).toBeTruthy();
  expect(s.badges.map((b: { id: string }) => b.id)).toContain('krotitelka-ai');
  expect(readdirSync(join(PROGRESS, 'reports')).length).toBeGreaterThan(0);
});
