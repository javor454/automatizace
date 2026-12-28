// Barkleys lifecycle (AK-RUN-01..03): main instance for the student, and a throwaway
// verification instance with its own DB on the same ports for mission checks and sniffing.
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { ROOT, barkleysUrl, bugStateFile, env } from './config.ts';
import { emit } from './events.ts';

type Mode = 'main' | 'verify';
let child: ChildProcess | null = null;
let mode: Mode = 'main';
let stopping = false;
let busy: Promise<unknown> = Promise.resolve();
let status: 'starting' | 'running' | 'stopped' | 'foreign' | 'verifying' = 'stopped';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function healthy(): Promise<boolean> {
  try {
    const res = await fetch(`${barkleysUrl()}/api/health`, { signal: AbortSignal.timeout(1500) });
    return res.ok;
  } catch {
    return false;
  }
}

function setStatus(s: typeof status) {
  status = s;
  emit('barkleys', { status });
}

export const barkleysStatus = () => status;

async function start(m: Mode) {
  mode = m;
  stopping = false;
  setStatus(m === 'verify' ? 'verifying' : 'starting');
  const db = m === 'verify' ? env.verifyDb : env.mainDb;
  if (m === 'verify') for (const suffix of ['', '-wal', '-shm']) rmSync(resolve(ROOT, db + suffix), { force: true });
  child = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', '--import', 'tsx', 'app/server/main.ts'], {
    cwd: ROOT,
    env: {
      ...process.env,
      APP_PORT: String(env.appPort),
      SIGN_PORT: String(env.signPort),
      DB_PATH: db,
      BUG_STATE_FILE: bugStateFile(),
      DATA_DIR: env.dataDir,
    },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  const current = child;
  child.on('exit', () => {
    if (child !== current) return;
    child = null;
    if (!stopping && mode === 'main') {
      setStatus('stopped');
      emit('toast', { kind: 'warning', text: 'Barkleys spadl, spouštím ho znovu…' });
      setTimeout(() => { if (!child) void start('main'); }, 1000);
    }
  });
  for (let i = 0; i < 100; i++) {
    if (await healthy()) {
      if (m === 'main') setStatus('running');
      return;
    }
    await sleep(150);
  }
  throw new Error('Barkleys se nepodařilo spustit.');
}

async function stop() {
  if (!child) return;
  stopping = true;
  const c = child;
  const exited = new Promise((r) => c.once('exit', r));
  c.kill('SIGTERM');
  await Promise.race([exited, sleep(5000)]);
  if (child === c) child = null;
  for (let i = 0; i < 40 && (await healthy()); i++) await sleep(100);
  setStatus('stopped');
}

export async function startMain() {
  if (await healthy()) {
    // Someone else (e.g. `npm run app`) already serves Barkleys; we can use it but not control it.
    setStatus('foreign');
    return;
  }
  await start('main');
}

export async function restartMain() {
  await stop();
  await start('main');
}

export async function shutdown() {
  await stop();
}

/** Runs fn against a fresh verification instance, then brings the main instance back. */
export function withVerifyInstance<T>(fn: () => Promise<T>): Promise<T> {
  const run = busy.then(async () => {
    if (status === 'foreign') throw new Error('Barkleys běží mimo Akademii (npm run app). Zastav ho a spusť Akademii znovu.');
    await stop();
    try {
      await start('verify');
      return await fn();
    } finally {
      await stop();
      await start('main');
    }
  });
  busy = run.catch(() => {});
  return run;
}

function controlToken() {
  const file = resolve(env.dataDir, 'control-token');
  return existsSync(file) ? readFileSync(file, 'utf8').trim() : '';
}

export async function setFlags(flags: { active?: string[]; sabotage?: string[]; features?: Record<string, boolean> }) {
  const res = await fetch(`${barkleysUrl()}/__control/bugs`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'X-Akademie-Token': controlToken() },
    body: JSON.stringify(flags),
  });
  if (!res.ok) throw new Error(`control API ${res.status}`);
}

export async function resetData() {
  await fetch(`${barkleysUrl()}/api/test/reset`, { method: 'POST' });
}
