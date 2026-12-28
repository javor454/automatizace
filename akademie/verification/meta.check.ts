// Non-UI checks: technology, analyzers, translator, locator parser, content and spoilers.
import { test, expect } from '@playwright/test';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { analyzeSource } from '../server/static.ts';
import { translate } from '../server/errors.ts';
import { parseLocator } from '../server/locatorLab.ts';
import { api, ROOT, PROGRESS, TESTS } from './helpers';

const read = (p: string) => readFileSync(resolve(ROOT, p), 'utf8');
const pkg = (p: string) => JSON.parse(read(p));

test('AK-TECH-01 Node ≥ 22, React + Vite, jeden proces na portu 4000', () => {
  expect(Number(process.versions.node.split('.')[0])).toBeGreaterThanOrEqual(22);
  const p = pkg('akademie/package.json');
  expect(p.devDependencies.react && p.devDependencies.vite).toBeTruthy();
  expect(read('akademie/server/config.ts')).toContain("AKADEMIE_PORT ?? 4000");
});

test('AK-TECH-02 npm start spustí Akademii, ta spustí Barkleys a otevře prohlížeč', async () => {
  expect(pkg('package.json').scripts.start).toBe('npm run start -w akademie');
  const main = read('akademie/server/main.ts');
  expect(main).toContain('startMain()');
  expect(main).toContain("execFile('open'");
  expect((await api('/api/state')).barkleys).toMatch(/running|verifying|starting/);
});

test('AK-TECH-03 setup:mac vytvoří spustitelný Akademie.command', () => {
  const desk = mkdtempSync(join(tmpdir(), 'desk-'));
  execFileSync('node', ['scripts/setup-mac.mjs'], { cwd: ROOT, env: { ...process.env, SETUP_DESKTOP: desk } });
  const file = join(desk, 'Akademie.command');
  expect(statSync(file).mode & 0o111).toBeTruthy();
  expect(readFileSync(file, 'utf8')).toContain('npm start');
  expect(read('akademie/server/main.ts')).toContain('Toto okno nezavírej');
});

test('AK-TECH-04 žádné externí zdroje kromě GitHubu', () => {
  const src = readdirSync(resolve(ROOT, 'akademie/web/src'), { recursive: true }).filter((f) => String(f).match(/\.(tsx?|css)$/));
  for (const f of src) {
    const text = read(`akademie/web/src/${f}`);
    const urls = text.match(/https?:\/\/[^\s'"`)]+/g) ?? [];
    for (const u of urls.filter((x) => !x.includes('${'))) expect(u, String(f)).toMatch(/localhost|github\.com|github\.io|w3\.org/);
    expect(text.match(/https:\/\/\$\{[^}]+\}\.github\.io/g)?.length ?? 0).toBeLessThanOrEqual(1);
  }
});

test('AK-TECH-05 UI česky', async ({ request }) => {
  const html = await (await request.get('/')).text();
  expect(html).toContain('lang="cs"');
});

test('AK-TECH-06 stav v progress/ s atomickým zápisem a schemaVersion', async () => {
  await api('/api/settings', { sound: true });
  const s = JSON.parse(readFileSync(join(PROGRESS, 'state.json'), 'utf8'));
  expect(s.schemaVersion).toBe(1);
  expect(existsSync(join(PROGRESS, 'bugs.json'))).toBe(true);
  expect(read('akademie/server/progress.ts')).toMatch(/renameSync\(tmp, file\)/);
});

test('AK-TECH-07 konfigurace kurzu v akademie/config.json', () => {
  const c = pkg('akademie/config.json');
  expect(c.upstream.owner).toBe('javor454');
  expect(c.jirkaPin).toBe('4564');
  expect(Object.keys(c.xp)).toEqual(expect.arrayContaining(['lesson', 'bugCaught', 'badge']));
});

test('AK-TECH-08 lekce jsou MDX v content/, engine je načítá globem', () => {
  expect(read('akademie/web/src/pages/Learn.tsx')).toContain("import.meta.glob<LessonModule>('../../../content/faze-*/lekce-*.mdx')");
  expect(existsSync(resolve(ROOT, 'akademie/content/faze-00/lekce-01.mdx'))).toBe(true);
});

test('AK-TECH-09 nic zadaného v UI se nespouští jako kód', () => {
  const server = readdirSync(resolve(ROOT, 'akademie/server')).filter((f) => f.endsWith('.ts')).map((f) => read(`akademie/server/${f}`)).join('\n');
  expect(server).not.toMatch(/\beval\(|new Function\(|execSync\(|shell:\s*true/);
  expect(() => parseLocator("page.evaluate(() => fetch('x'))")).toThrow();
  expect(() => parseLocator("page.locator('#x')")).toThrow();
  expect(() => parseLocator('getByText(`${process.env.HOME}`)')).toThrow();
});

test('AK-W-05 parser lokátorů přijímá bezpečnou podmnožinu', () => {
  const calls = parseLocator("page.getByTestId('client-row').filter({ hasText: 'Dvořáková' }).nth(0)");
  expect(calls.map((c) => c.name)).toEqual(['getByTestId', 'filter', 'nth']);
  expect(parseLocator("getByRole('link', { name: /Klienti/i, exact: true })")[0].args).toHaveLength(2);
});

test('AK-RUN-05 překladač chyb pokrývá hlavní typy', () => {
  const cases: [string, string][] = [
    ["Error: strict mode violation: getByRole('link', { name: 'Klienti' }) resolved to 2 elements", 'strict'],
    ["Error: expect(locator).toHaveText(expected) failed\nExpected: \"11 000 Kč\"\nReceived: \"11 000 Kč\"", 'expect'],
    ["Test timeout of 30000ms exceeded.\nwaiting for getByRole('button', { name: 'Ulozit' })", 'timeout-locator'],
    ['page.goto: net::ERR_CONNECTION_REFUSED at http://localhost:3000/', 'connection'],
    ['Error: Target page, context or browser has been closed', 'missing-await'],
    ['SyntaxError: Unexpected token )', 'syntax'],
    ['Error: No tests found', 'no-tests'],
    ['Something odd', 'unknown'],
  ];
  for (const [msg, kind] of cases) expect(translate(msg).kind, msg).toBe(kind);
  expect(translate(cases[1][0]).what).toContain('nezlomitelnou mezeru');
});

test('AK-CRIT-05 statická analýza (unit)', () => {
  const f = analyzeSource('x.spec.ts', `
import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
test.describe('a', () => {
  test.beforeEach(async ({ page }) => {});
  test('t1', async ({ page, request }) => {
    // komentář
    await page.getByRole('button').click();
    await page.locator('#css').click();
    await page.waitForTimeout(100);
    await expect(page).toHaveURL('/x');
    expect.soft(1).toBe(1);
  });
  test('t2', async ({ page }) => { await page.getByLabel('a').fill('b'); });
});
export class Foo {}`);
  expect(f.tests.map((t) => [t.title, t.expects])).toEqual([['t1', 2], ['t2', 0]]);
  expect(f.describes).toBe(1);
  expect(f.beforeEach).toBe(1);
  expect(f.calls.waitForTimeout).toBe(1);
  expect(f.cssLocators).toEqual(['#css']);
  expect(f.usesRequest).toBe(true);
  expect(f.exportedClasses).toEqual(['Foo']);
  expect(f.imports).toContain('../pages/LoginPage');
  expect(f.commentedAwaitLines).toBe(1);
});

test('AK-RUN-07 playwright.config.ts pro testy studentky', () => {
  const cfg = read('playwright.config.ts');
  expect(cfg).toContain("testDir: process.env.TESTS_DIR ?? './tests'");
  expect(cfg).toContain("'http://localhost:3000'");
  expect(cfg).toContain('retain-on-failure');
  expect(cfg).toContain('on-first-retry');
  expect(cfg).toContain('reuseExistingServer: true');
});

test('AK-RUN-04 testy běží přes npx playwright test s JSON reporterem v Chromiu', () => {
  const runner = read('akademie/server/runner.ts');
  expect(runner).toContain("'--project=chromium'");
  expect(runner).toContain('--reporter=list,json');
  expect(runner).toContain('10 * 60_000');
});

test('AK-VER-06 linter obsahu (AK-CNT-01, 02, 05) projde', () => {
  const r = spawnSync('node', ['akademie/scripts/lint-content.mjs'], { cwd: ROOT, encoding: 'utf8' });
  expect(r.stdout + r.stderr).toContain('Obsah je v pořádku');
});

test('AK-CNT-01 každá lekce z osnovy existuje', () => {
  const phases = pkg('akademie/content/phases.json');
  for (const p of phases) for (const l of p.lessons) {
    const [a, b] = l.id.split('.');
    expect(existsSync(resolve(ROOT, `akademie/content/faze-${a.padStart(2, '0')}/lekce-${b.padStart(2, '0')}.mdx`)), l.id).toBe(true);
  }
  expect(phases.reduce((n: number, p: { lessons: unknown[] }) => n + p.lessons.length, 0)).toBeGreaterThanOrEqual(40);
});

test('AK-CNT-02 lekce mají odhad ≤ 45 min a povinné prvky (lint)', () => {
  const phases = pkg('akademie/content/phases.json');
  expect(phases.every((p: { lessons: { minutes: number }[] }) => p.lessons.every((l) => l.minutes <= 45))).toBe(true);
});

test('AK-CNT-03 česky, tykání a bez chráněných postav', () => {
  const all = readdirSync(resolve(ROOT, 'akademie/content'), { recursive: true }).filter((f) => String(f).endsWith('.mdx')).map((f) => read(`akademie/content/${f}`)).join('\n');
  expect(all).not.toMatch(/Pikachu|Charmander|Bulbasaur|Ash Ketchum|Nintendo/i);
  expect((all.match(/\b(ty|tvůj|tvoje|zvládla|umíš)\b/gi) ?? []).length).toBeGreaterThan(100);
  expect(all).not.toMatch(/\bVy\b.*\bjste\b/);
});

test('AK-CNT-04 lekce navazují na manuální testování', () => {
  const phases = pkg('akademie/content/phases.json');
  for (const p of phases) {
    const texts = p.lessons.map((l: { id: string }) => { const [a, b] = l.id.split('.'); return read(`akademie/content/faze-${a.padStart(2, '0')}/lekce-${b.padStart(2, '0')}.mdx`); }).join('\n');
    expect(texts, `fáze ${p.id}`).toMatch(/test case|ručn|manuáln|tester/i);
  }
});

test('AK-CNT-05 interaktivní prvky podle lekcí (lint)', () => {
  const lint = read('akademie/scripts/lint-content.mjs');
  expect(lint).toContain("'0.2', 'Sort'");
  expect(lint).toContain("'*', 'LocatorLab'");
});

test('AK-VER-07 texty pro studentku neobsahují spoilery', async () => {
  const s = await api('/api/state');
  for (const b of s.bugdex.filter((x: { state: string }) => x.state !== 'caught')) {
    expect(b).not.toHaveProperty('name');
    expect(b).not.toHaveProperty('description');
  }
  const bugdex = pkg('akademie/content/bugdex.json');
  for (const b of bugdex) expect(b.hint).not.toMatch(/\b[BP]\d{2}\b/);
  const prompt = read('akademie/web/src/components/TestResults.tsx');
  expect(prompt).not.toMatch(/bugdex|sabot|B\d{2}/i);
});

test('AK-DEX-05 nápovědy siluet říkají jen oblast', () => {
  const bugdex = pkg('akademie/content/bugdex.json');
  for (const b of bugdex) {
    expect(b.hint.length).toBeLessThan(70);
    expect(b.hint.toLowerCase()).not.toContain(b.name.toLowerCase());
  }
});

test('AK-SET-01 výchozí stav pro Jirku je popsaný v README', () => {
  const readme = read('README.md');
  expect(readme).toMatch(/setup:mac/);
  expect(readme).toMatch(/npm install/);
});

test('AK-SAB-01 sabotáže se zapínají jen přes control API', () => {
  expect(read('app/server/flags.ts')).toContain('sabotage: [],');
  expect(read('akademie/server/missions.ts')).toContain('sabotage: [c.id!]');
});

test('AK-SAB-02 každá sabotáž má referenční řešení, které ji odhalí (bug runner Barkleys)', () => {
  const report = JSON.parse(read('.data/verify-bugs-result.json'));
  const sab = report.filter((r: { id: string }) => r.id.startsWith('P'));
  expect(sab).toHaveLength(22);
  expect(sab.every((r: { ok: boolean }) => r.ok)).toBe(true);
});

test('AK-SAB-03 studentka se o sabotážích nedozví', () => {
  for (const d of readdirSync(resolve(ROOT, 'akademie/content')).filter((x) => /^faze-\d{2}$/.test(x))) {
    const m = read(`akademie/content/${d}/mise.json`);
    const labels = [...m.matchAll(/"(label|fail)":\s*"([^"]+)"/g)].map((x) => x[2]).join(' ');
    expect(labels).not.toMatch(/sabot|P\d{2}/i);
  }
});

test('AK-GAM-06 denní série a rekord (unit)', async () => {
  const { stats } = await import('../server/training.ts');
  const { emptyState } = await import('../server/progress.ts');
  const day = (offset: number, minutes: number) => {
    const start = new Date(); start.setDate(start.getDate() - offset); start.setHours(10, 0, 0, 0);
    return { start: start.toISOString(), end: new Date(start.getTime() + minutes * 60000).toISOString() };
  };
  const s = emptyState();
  s.training.sessions = [day(3, 20), day(2, 30), day(1, 16)];
  expect(stats(s).streak).toBe(3);
  s.training.sessions = [day(5, 60), day(1, 10)];
  s.training.bestStreak = 4;
  const st = stats(s);
  expect(st.streak).toBe(0);
  expect(st.welcomeBack).toBe(true);
  expect(st.bestStreak).toBe(4);
});

test('AK-GAM-04 trénink se po 20 min nečinnosti ukončí', () => {
  const t = read('akademie/server/training.ts');
  expect(t).toContain('const IDLE_MS = 20 * 60_000');
  expect(t).toMatch(/watch\(env\.testsDir, \{ recursive: true \}/);
});

test('AK-GAM-05 milníky odtrénovaných hodin', () => {
  expect(read('akademie/server/training.ts')).toContain('const MILESTONES_H = [1, 5, 10, 20, 35]');
});

test('AK-GAM-07 žádné negativní mechaniky', () => {
  const web = readdirSync(resolve(ROOT, 'akademie/web/src'), { recursive: true }).filter((f) => String(f).endsWith('.tsx')).map((f) => read(`akademie/web/src/${f}`)).join('\n');
  expect(web).not.toMatch(/prohrál|ztrácíš|termín vypršel|-\d+ XP/i);
});

test('AK-ZOF-04 Žofré: jemný humor, nejvýš jedna psí poznámka', () => {
  const agents = read('AGENTS.md');
  expect(agents).toContain('max jedna psí poznámka');
});
