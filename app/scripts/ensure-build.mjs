// Builds the web UI when dist is missing or older than any source file (keeps `npm start` one command).
import { existsSync, statSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const appDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(appDir, 'web/dist/index.html');

function newest(dir) {
  let max = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    max = Math.max(max, entry.isDirectory() ? newest(p) : statSync(p).mtimeMs);
  }
  return max;
}

const sources = [join(appDir, 'web/src'), join(appDir, 'shared')];
const srcTime = Math.max(...sources.map(newest), statSync(join(appDir, 'web/index.html')).mtimeMs);
if (!existsSync(dist) || statSync(dist).mtimeMs < srcTime) {
  console.log('Sestavuji frontend Barkleys…');
  execSync('npx vite build --config web/vite.config.ts --logLevel warn', { cwd: appDir, stdio: 'inherit' });
}
