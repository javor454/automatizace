// Builds the Akademie and Barkleys UIs when sources are newer than the build (keeps start one command).
import { existsSync, statSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..');
const newest = (d) => readdirSync(d, { withFileTypes: true })
  .reduce((m, e) => Math.max(m, e.isDirectory() ? newest(join(d, e.name)) : statSync(join(d, e.name)).mtimeMs), 0);

const dist = join(dir, 'web/dist/index.html');
const src = Math.max(newest(join(dir, 'web/src')), newest(join(dir, 'content')), statSync(join(dir, 'web/index.html')).mtimeMs);
if (!existsSync(dist) || statSync(dist).mtimeMs < src) {
  console.log('Sestavuji Akademii…');
  execSync('npx vite build --config web/vite.config.ts --logLevel warn', { cwd: dir, stdio: 'inherit' });
}
execSync('node scripts/ensure-build.mjs', { cwd: join(dir, '../app'), stdio: 'inherit' });
