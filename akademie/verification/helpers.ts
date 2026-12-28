import { cpSync, mkdirSync, readdirSync, rmSync, existsSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { request as httpRequest } from 'node:http';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const AK = 'http://localhost:4100';
export const TESTS = resolve(ROOT, '.data/akv/tests');
export const PROGRESS = resolve(ROOT, '.data/akv/progress');
export const SOLUTIONS = resolve(ROOT, 'akademie/verification/solutions');
export const NEGATIVE = resolve(ROOT, 'akademie/verification/negative');
export const PIN = '4564';

export async function api<T = any>(path: string, body?: unknown, jirka = false): Promise<T> {
  const res = await fetch(AK + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(jirka ? { 'x-jirka-pin': PIN } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`${path}: ${res.status} ${JSON.stringify(data)}`);
  return data as T;
}

export function clearTests() {
  if (existsSync(TESTS)) for (const f of readdirSync(TESTS)) rmSync(join(TESTS, f), { recursive: true, force: true });
  mkdirSync(TESTS, { recursive: true });
}

export function copyInto(src: string, rel: string) {
  cpSync(src, join(TESTS, rel), { recursive: true });
}

/** Brand new student who already went through the welcome screen. */
export async function freshStudent() {
  await api('/api/jirka/reset', { confirm: 'RESET' }, true);
  clearTests();
  await api('/api/student', { name: 'Jana', welcomed: true });
}

export const state = () => api('/api/state');

export async function completeLessons(phase: number) {
  const { phases } = await api<{ phases: { id: number; lessons: { id: string }[] }[] }>('/api/content');
  for (const l of phases.find((p) => p.id === phase)!.lessons) await api(`/api/lessons/${l.id}/complete`, {});
}

export type Check = { ok: boolean; missionDone: boolean; results: { label: string; ok: boolean | null; message: string }[]; failures: unknown[] };
export const check = (mission: string, part = 'main') => api<Check>(`/api/missions/${mission}/${part}/check`, {});
export const failedLabels = (c: Check) => c.results.filter((r) => r.ok !== true).map((r) => r.label);

/**
 * Runs setup once per verification run even if Playwright restarts the worker after a failure
 * (beforeAll would otherwise wipe the progress in the middle of the suite).
 */
export async function once(name: string, fn: () => Promise<void>) {
  const flag = resolve(ROOT, `.data/akv/.once-${name}`);
  if (existsSync(flag)) return;
  await fn();
  mkdirSync(dirname(flag), { recursive: true });
  writeFileSync(flag, new Date().toISOString());
}

/** POST without client-side timeout (sniffing can take ~10 min; Node fetch gives up after 5). */
export function longPost<T = any>(path: string, body: unknown = {}): Promise<T> {
  return new Promise((done, fail) => {
    const data = JSON.stringify(body);
    const req = httpRequest(AK + path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } }, (res) => {
      let text = '';
      res.on('data', (c) => { text += c; });
      res.on('end', () => (res.statusCode && res.statusCode < 400 ? done(JSON.parse(text)) : fail(new Error(`${path}: ${res.statusCode} ${text}`))));
    });
    req.setTimeout(0);
    req.on('error', fail);
    req.end(data);
  });
}
