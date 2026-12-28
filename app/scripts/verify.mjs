// `npm run verify` (AC-VER-05): AC suite in all browsers + bug runner, then a table AC → status.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = resolve(APP_DIR, '..');
const DATA = resolve(ROOT, '.data');
mkdirSync(DATA, { recursive: true });

const acJson = resolve(DATA, 'verify-ac.json');
console.log('1/2 Ověřuji akceptační kritéria (meta, Chromium, Firefox, WebKit)…');
spawnSync('npx', ['playwright', 'test', '-c', 'verification/playwright.config.ts',
  '--project=meta', '--project=chromium', '--project=firefox', '--project=webkit', '--reporter=json'], {
  cwd: APP_DIR, stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: acJson },
});

console.log('2/2 Ověřuji bugy a sabotáže…');
const bugRun = spawnSync('npm', ['run', 'verify:bugs'], { cwd: APP_DIR, stdio: 'inherit' });
const bugRows = existsSync(resolve(DATA, 'verify-bugs-result.json'))
  ? JSON.parse(readFileSync(resolve(DATA, 'verify-bugs-result.json'), 'utf8'))
  : [];

// Collect AC test results: id -> list of statuses across projects.
const results = new Map();
if (!existsSync(acJson)) {
  console.error(`::error title=verify::Playwright nevytvořil ${acJson}`);
  process.exit(1);
}
const report = JSON.parse(readFileSync(acJson, 'utf8'));
for (const e of report.errors ?? []) console.error(`::error title=playwright::${String(e.message ?? '').slice(0, 400).replace(/\n/g, ' ')}`);
const failures = [];
const walk = (suite) => {
  for (const spec of suite.specs ?? []) {
    const id = spec.title.split(' ')[0];
    if (!/^AC-[A-Z]+-\d+$/.test(id)) continue;
    for (const t of spec.tests) for (const r of t.results) {
      if (!results.has(id)) results.set(id, []);
      results.get(id).push({ project: t.projectName, status: r.status });
      if (r.status !== 'passed') failures.push(`${id} [${t.projectName}] ${(r.error?.message ?? r.status).replace(/\u001b\[[0-9;]*m/g, '').slice(0, 400)}`);
    }
  }
  for (const c of suite.suites ?? []) walk(c);
};
for (const s of report.suites ?? []) walk(s);

const specIds = [...readFileSync(resolve(ROOT, 'docs/spec-app.md'), 'utf8').matchAll(/^\| (AC-[A-Z]+-\d+) \|/gm)].map((m) => m[1]);
const bugs = bugRows.filter((r) => r.id.startsWith('B'));
const sab = bugRows.filter((r) => r.id.startsWith('P'));
const allBugsOk = bugs.length === 22 && bugs.every((r) => r.ok);
const onOff = (rows) => rows.length === 22 && rows.every((r) => r.on1 === 'failed' && r.off === 'passed');

// Requirements proven by the bug runner rather than by an AC-prefixed test.
const derived = {
  'AC-BUG-01': bugs.length === 22 && bugs.every((r) => r.isolation === 'passed'),
  'AC-BUG-06': bugs.length === 22 && bugs.every((r) => r.on1 === 'failed' && r.on2 === 'failed'),
  'AC-BUG-07': onOff(bugs),
  'AC-VER-03': onOff(bugs) && onOff(sab),
  'AC-VER-04': bugs.length === 22 && bugs.every((r) => r.isolation === 'passed'),
};

const rows = [];
for (const id of specIds) {
  if (id in derived) { rows.push({ id, ok: derived[id], note: 'bug-runner' }); continue; }
  if (['AC-VER-01', 'AC-VER-02', 'AC-VER-05'].includes(id)) continue;
  const r = results.get(id) ?? [];
  const ok = r.length > 0 && r.every((x) => x.status === 'passed');
  rows.push({ id, ok, note: r.length ? [...new Set(r.map((x) => x.project))].join(',') : 'NEPOKRYTO' });
}
const covered = rows.every((r) => r.note !== 'NEPOKRYTO');
const browsersGreen = ['chromium', 'firefox', 'webkit'].every((p) =>
  [...results.values()].flat().filter((x) => x.project === p).every((x) => x.status === 'passed'));
rows.push({ id: 'AC-VER-01', ok: covered, note: 'pokrytí' });
rows.push({ id: 'AC-VER-02', ok: browsersGreen, note: '3 prohlížeče' });
const everything = rows.every((r) => r.ok) && allBugsOk && bugRun.status === 0;
rows.push({ id: 'AC-VER-05', ok: everything, note: 'celkem' });

console.log('\nAkceptační kritéria Barkleys');
for (const r of rows) console.log(`${r.ok ? '✅' : '❌'} ${r.id.padEnd(11)} ${r.note}`);
const failed = rows.filter((r) => !r.ok);
console.log(`\n${rows.length - failed.length}/${rows.length} splněno.`);
writeFileSync(resolve(DATA, 'verify-app-report.json'), JSON.stringify(rows, null, 2));
// In CI, surface failures as annotations (readable without downloading logs).
if (process.env.GITHUB_ACTIONS) {
  for (const f of failures.slice(0, 8)) console.log(`::error title=AC::${f.replace(/\n/g, ' ')}`);
  for (const r of bugRows.filter((x) => !x.ok).slice(0, 2)) console.log(`::error title=${r.id}::${JSON.stringify(r)}`);
}
process.exit(everything ? 0 : 1);
