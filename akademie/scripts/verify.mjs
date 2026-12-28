// `npm run verify -w akademie` (AK-VER-08): content lint + Akademie verification suite, table AK → status.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const AK_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = resolve(AK_DIR, '..');
const DATA = resolve(ROOT, '.data');
mkdirSync(DATA, { recursive: true });

console.log('1/2 Kontrola obsahu…');
const lint = spawnSync('node', ['akademie/scripts/lint-content.mjs'], { cwd: ROOT, encoding: 'utf8' });
process.stdout.write(lint.stdout);

console.log('2/2 Ověřovací sada Akademie (meta, UI, simulovaná studentka, čmuchání)…');
const out = resolve(DATA, 'verify-akademie.json');
spawnSync('npx', ['playwright', 'test', '-c', 'akademie/verification/playwright.config.ts', '--reporter=list,json'], {
  cwd: ROOT, stdio: ['ignore', 'inherit', 'inherit'], env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: out },
});

const results = new Map();
if (existsSync(out)) {
  const report = JSON.parse(readFileSync(out, 'utf8'));
  const walk = (suite) => {
    for (const spec of suite.specs ?? []) {
      const id = spec.title.split(' ')[0];
      for (const t of spec.tests) for (const r of t.results) {
        if (!results.has(id)) results.set(id, []);
        results.get(id).push(r.status);
      }
    }
    for (const c of suite.suites ?? []) walk(c);
  };
  for (const s of report.suites ?? []) walk(s);
}

const ids = [...readFileSync(resolve(ROOT, 'docs/spec-akademie.md'), 'utf8').matchAll(/^\| (AK-[A-Z]+-\d+) \|/gm)].map((m) => m[1]);
const appReport = existsSync(resolve(DATA, 'verify-app-report.json')) ? JSON.parse(readFileSync(resolve(DATA, 'verify-app-report.json'), 'utf8')) : [];
const rows = [];
for (const id of ids) {
  if (['AK-VER-01', 'AK-VER-08'].includes(id)) continue;
  const r = results.get(id) ?? [];
  rows.push({ id, ok: r.length > 0 && r.every((s) => s === 'passed'), note: r.length ? `${r.length} test(ů)` : 'NEPOKRYTO' });
}
rows.find((r) => r.id === 'AK-VER-06').ok &&= lint.status === 0;
rows.push({ id: 'AK-VER-01', ok: rows.every((r) => r.note !== 'NEPOKRYTO'), note: 'pokrytí' });
const appOk = appReport.length > 0 && appReport.every((r) => r.ok);
const all = rows.every((r) => r.ok) && appOk;
rows.push({ id: 'AK-VER-08', ok: all, note: appOk ? 'Barkleys + Akademie' : 'chybí zelené ověření Barkleys (npm run verify -w app)' });

console.log('\nAkceptační kritéria Akademie');
for (const r of rows) console.log(`${r.ok ? '✅' : '❌'} ${r.id.padEnd(11)} ${r.note}`);
console.log(`\n${rows.filter((r) => r.ok).length}/${rows.length} splněno.`);
writeFileSync(resolve(DATA, 'verify-akademie-report.json'), JSON.stringify(rows, null, 2));
process.exit(all ? 0 : 1);
