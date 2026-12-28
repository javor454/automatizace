// Proves every hidden bug and sabotage (AC-VER-03/04, AC-BUG-01/06/07):
//   on   (twice) — test with only its own flag on must FAIL, both times (deterministic)
//   off          — test with no flags must PASS
//   isolation    — bug test with all *other* bugs on must PASS
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = resolve(APP_DIR, '../.data');
mkdirSync(DATA, { recursive: true });

type Status = 'passed' | 'failed' | 'missing';
type Mode = 'on' | 'off' | 'isolation';

function run(mode: Mode, grep?: string): Map<string, Status> {
  const out = resolve(DATA, `verify-bugs-${mode}.json`);
  const args = ['playwright', 'test', '-c', 'verification/playwright.config.ts', '--project=bugs', '--reporter=json'];
  if (grep) args.push('-g', grep);
  spawnSync('npx', args, {
    cwd: APP_DIR,
    stdio: ['ignore', 'ignore', 'inherit'],
    env: {
      ...process.env,
      VERIFY_MODE: mode,
      VERIFY_REUSE: '1',
      PLAYWRIGHT_JSON_OUTPUT_NAME: out,
      // A failure is the expected outcome in "on" mode; no need to wait the full timeout.
      VERIFY_EXPECT_TIMEOUT: mode === 'on' ? '3000' : '6000',
    },
  });
  const report = JSON.parse(readFileSync(out, 'utf8'));
  const results = new Map<string, Status>();
  const walk = (suite: any) => {
    for (const spec of suite.specs ?? []) {
      const id = spec.title.split(' ')[0];
      const statuses = spec.tests.flatMap((t: any) => t.results.map((r: any) => r.status));
      results.set(id, statuses.length && statuses.every((s: string) => s === 'passed') ? 'passed' : 'failed');
    }
    for (const child of suite.suites ?? []) walk(child);
  };
  for (const s of report.suites ?? []) walk(s);
  return results;
}

const ids = [
  ...Array.from({ length: 22 }, (_, i) => `B${String(i + 1).padStart(2, '0')}`),
  ...Array.from({ length: 22 }, (_, i) => `P${String(i + 1).padStart(2, '0')}`),
];

console.log('Ověřuji bugy a sabotáže (4 běhy)…');
const on1 = run('on');
const on2 = run('on');
const off = run('off');
const iso = run('isolation', 'B\\d{2} ');

const rows = ids.map((id) => {
  const r = {
    id,
    on1: on1.get(id) ?? 'missing',
    on2: on2.get(id) ?? 'missing',
    off: off.get(id) ?? 'missing',
    isolation: id.startsWith('B') ? (iso.get(id) ?? 'missing') : 'n/a',
  };
  const ok = r.on1 === 'failed' && r.on2 === 'failed' && r.off === 'passed' && (r.isolation === 'passed' || r.isolation === 'n/a');
  return { ...r, ok };
});

const pad = (s: string, n: number) => s.padEnd(n);
console.log(`\n${pad('ID', 5)} ${pad('zapnuto', 10)} ${pad('znovu', 10)} ${pad('vypnuto', 10)} ${pad('izolace', 10)} výsledek`);
for (const r of rows) {
  console.log(`${pad(r.id, 5)} ${pad(r.on1, 10)} ${pad(r.on2, 10)} ${pad(r.off, 10)} ${pad(r.isolation, 10)} ${r.ok ? 'OK' : 'FAIL'}`);
}
writeFileSync(resolve(DATA, 'verify-bugs-result.json'), JSON.stringify(rows, null, 2));
const failed = rows.filter((r) => !r.ok);
console.log(failed.length ? `\n${failed.length} položek neprošlo.` : '\nVšechny bugy a sabotáže ověřeny.');
process.exit(failed.length ? 1 : 0);
