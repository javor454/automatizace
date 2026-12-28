import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const DATA_DIR = process.env.DATA_DIR ?? resolve(ROOT, '.data');

export const config = {
  appPort: Number(process.env.APP_PORT ?? 3000),
  signPort: Number(process.env.SIGN_PORT ?? 3001),
  dbPath: process.env.DB_PATH ? resolve(ROOT, process.env.DB_PATH) : resolve(DATA_DIR, 'barkleys.db'),
  bugStateFile: process.env.BUG_STATE_FILE
    ? resolve(ROOT, process.env.BUG_STATE_FILE)
    : resolve(ROOT, 'progress/bugs.json'),
  controlTokenFile: resolve(DATA_DIR, 'control-token'),
  latency: process.env.LATENCY !== '0',
  webDist: resolve(ROOT, 'app/web/dist'),
};

export const appOrigin = () => `http://localhost:${config.appPort}`;
export const signOrigin = () => `http://localhost:${config.signPort}`;
