import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { readFileSync } from 'node:fs';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const AKADEMIE_DIR = resolve(ROOT, 'akademie');
export const CONTENT_DIR = resolve(AKADEMIE_DIR, 'content');

const fromRoot = (p: string | undefined, fallback: string) => resolve(ROOT, p ?? fallback);

export type CourseConfig = {
  upstream: { owner: string; repo: string; sshUrl: string; httpsUrl: string };
  jirkaPin: string;
  xp: Record<string, number>;
  levels: { title: string; xp: number }[];
};

export const course: CourseConfig = JSON.parse(readFileSync(resolve(AKADEMIE_DIR, 'config.json'), 'utf8'));

// Every path and port is overridable so the verification suite can run an isolated instance.
export const env = {
  port: Number(process.env.AKADEMIE_PORT ?? 4000),
  appPort: Number(process.env.APP_PORT ?? 3000),
  signPort: Number(process.env.SIGN_PORT ?? 3001),
  progressDir: fromRoot(process.env.PROGRESS_DIR, 'progress'),
  testsDir: fromRoot(process.env.TESTS_DIR, 'tests'),
  dataDir: fromRoot(process.env.DATA_DIR, '.data'),
  mainDb: process.env.BARKLEYS_DB ?? '.data/barkleys.db',
  verifyDb: process.env.BARKLEYS_VERIFY_DB ?? '.data/verify.db',
  openBrowser: process.env.NO_OPEN !== '1',
  fakeSystem: process.env.AKADEMIE_FAKE_SYSTEM ? resolve(ROOT, process.env.AKADEMIE_FAKE_SYSTEM) : null,
  webDist: resolve(AKADEMIE_DIR, 'web/dist'),
};

export const barkleysUrl = () => `http://localhost:${env.appPort}`;
export const bugStateFile = () => resolve(env.progressDir, 'bugs.json');
