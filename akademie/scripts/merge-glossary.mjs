// Merges faze-XX/slovnicek.json files into content/slovnicek.json (used by the web app).
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const CONTENT = resolve(dirname(fileURLToPath(import.meta.url)), '../content');
const all = new Map();
for (const d of readdirSync(CONTENT).filter((x) => /^faze-\d{2}$/.test(x)).sort()) {
  const f = join(CONTENT, d, 'slovnicek.json');
  if (!existsSync(f)) continue;
  for (const e of JSON.parse(readFileSync(f, 'utf8'))) if (!all.has(e.id)) all.set(e.id, e);
}
writeFileSync(join(CONTENT, 'slovnicek.json'), `${JSON.stringify([...all.values()], null, 2)}\n`);
console.log(`Slovníček: ${all.size} pojmů.`);
