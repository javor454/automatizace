import { rmSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { ROOT } from './helpers';

// Fresh progress and tests for every verification run. Runs before the web server starts.
export default function globalSetup() {
  rmSync(resolve(ROOT, '.data/akv'), { recursive: true, force: true });
  mkdirSync(resolve(ROOT, '.data/akv/tests'), { recursive: true });
}
