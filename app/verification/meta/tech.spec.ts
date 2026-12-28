// Non-browser checks of technical requirements.
import { test, expect } from '@playwright/test';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { ROOT, APP } from '../fixtures';

const pkg = (p: string) => JSON.parse(readFileSync(resolve(ROOT, p), 'utf8'));

test('AC-TECH-01 bez nativních závislostí, které se kompilují při instalaci', () => {
  const lock = pkg('package-lock.json');
  const withScripts = Object.entries<any>(lock.packages).filter(([, v]) => v.hasInstallScript).map(([k]) => k);
  // esbuild only verifies its prebuilt binary, fsevents ships a prebuilt binary; neither compiles.
  expect(withScripts.filter((k) => !['node_modules/esbuild', 'node_modules/fsevents'].includes(k))).toEqual([]);
  expect(Object.values<any>(lock.packages).filter((v) => v.gypfile)).toEqual([]);
  expect(Number(process.versions.node.split('.')[0])).toBeGreaterThanOrEqual(22);
});

test('AC-TECH-02 npm start spustí app i podpis a do 10 s odpovídá health', async () => {
  test.setTimeout(60_000);
  const env = { ...process.env, APP_PORT: '3300', SIGN_PORT: '3301', DB_PATH: '.data/meta.db', BUG_STATE_FILE: '.data/meta-bugs.json' };
  const child = spawn('npm', ['run', 'start', '-w', 'app'], { cwd: ROOT, env, stdio: 'ignore', detached: true });
  const started = Date.now();
  let healthy = false;
  try {
    while (Date.now() - started < 10_000) {
      try {
        const res = await fetch('http://localhost:3300/api/health');
        if (res.ok && (await res.json()).status === 'ok') { healthy = true; break; }
      } catch { /* not yet */ }
      await new Promise((r) => setTimeout(r, 200));
    }
    expect(healthy).toBe(true);
    expect((await fetch('http://localhost:3301/api/tablet/status')).ok).toBe(true);
  } finally {
    process.kill(-child.pid!, 'SIGTERM');
  }
});

test('AC-TECH-04 SQLite přes node:sqlite, DB v .data a v .gitignore', () => {
  const db = readFileSync(resolve(ROOT, 'app/server/db.ts'), 'utf8');
  expect(db).toContain("from 'node:sqlite'");
  expect(existsSync(resolve(ROOT, '.data/verify-app.db'))).toBe(true);
  expect(readFileSync(resolve(ROOT, '.gitignore'), 'utf8')).toMatch(/^\.data\/$/m);
  const cfg = readFileSync(resolve(ROOT, 'app/server/config.ts'), 'utf8');
  expect(cfg).toContain('DB_PATH');
  expect(cfg).toContain('BUG_STATE_FILE');
});

test('AC-TECH-05 React + Vite, frontend i API z jednoho procesu', async () => {
  const app = pkg('app/package.json');
  expect(app.devDependencies.react).toBeTruthy();
  expect(app.devDependencies.vite).toBeTruthy();
  const html = await (await fetch(`${APP}/klienti`)).text();
  expect(html).toContain('<div id="root">');
  expect((await (await fetch(`${APP}/api/health`)).json()).status).toBe('ok');
});

test('AC-TECH-09 reset dat do 2 s přes npm run reset i API', async () => {
  const t0 = Date.now();
  const res = await fetch(`${APP}/api/test/reset`, { method: 'POST' });
  expect(res.ok).toBe(true);
  expect(Date.now() - t0).toBeLessThan(2000);
  expect(pkg('package.json').scripts.reset).toBeTruthy();
  expect(pkg('app/package.json').scripts.reset).toContain('reset-cli');
});

test('AC-TECH-10 spustitelné v GitHub Actions přes webServer', () => {
  const wf = resolve(ROOT, '.github/workflows/barkleys-verify.yml');
  expect(existsSync(wf)).toBe(true);
  const yml = readFileSync(wf, 'utf8');
  expect(yml).toContain('ubuntu-latest');
  expect(yml).toContain('npm run verify');
  const cfg = readFileSync(resolve(ROOT, 'playwright.config.ts'), 'utf8');
  expect(cfg).toContain('webServer');
});
