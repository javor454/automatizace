// Runs the student's Playwright tests and normalises the JSON report (AK-RUN-04).
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { ROOT, barkleysUrl, env } from './config.ts';
import { emit } from './events.ts';

export type TestResult = {
  id: string; // file:line — unique location used to re-run a single test
  file: string; // relative to tests dir
  line: number;
  title: string;
  status: 'passed' | 'failed' | 'timedOut' | 'skipped' | 'interrupted';
  durationMs: number;
  error?: { message: string; file?: string; line?: number };
  trace?: string;
};

export type RunResult = { tests: TestResult[]; errors: string[]; durationMs: number };

const stripAnsi = (s: string) => s.replace(/\u001b\[[0-9;]*m/g, '');

export async function runTests(targets: string[], opts: { repeatEach?: number; label?: string } = {}): Promise<RunResult> {
  const out = resolve(env.dataDir, `akademie-run-${process.pid}.json`);
  rmSync(out, { force: true });
  const args = ['playwright', 'test', '--project=chromium', '--reporter=list,json', '--retries=0'];
  if (opts.repeatEach) args.push(`--repeat-each=${opts.repeatEach}`);
  // Targets are paths relative to the tests dir, optionally with :line.
  args.push(...targets.map((t) => relative(ROOT, resolve(env.testsDir, t))));
  const started = Date.now();
  emit('run', { phase: 'start', label: opts.label ?? '' });

  await new Promise<void>((done) => {
    const child = spawn('npx', args, {
      cwd: ROOT,
      env: {
        ...process.env,
        AKADEMIE: '1',
        BASE_URL: barkleysUrl(),
        TESTS_DIR: env.testsDir,
        PLAYWRIGHT_JSON_OUTPUT_NAME: out,
        FORCE_COLOR: '0',
      },
    });
    const timer = setTimeout(() => child.kill('SIGTERM'), 10 * 60_000);
    child.stdout.on('data', (buf: Buffer) => {
      for (const line of stripAnsi(buf.toString()).split('\n')) {
        const m = line.match(/^\s*(✓|✘|-)\s+\d+\s+.*?›\s+(.*?)(?:\s+\(\d+.*\))?$/);
        if (m) emit('run', { phase: 'test', ok: m[1] === '✓', title: m[2] });
      }
    });
    child.stderr.on('data', () => {});
    child.on('close', () => { clearTimeout(timer); done(); });
  });

  const result: RunResult = { tests: [], errors: [], durationMs: Date.now() - started };
  if (!existsSync(out)) {
    result.errors.push('Testy se nepodařilo spustit.');
    return result;
  }
  const report = JSON.parse(readFileSync(out, 'utf8'));
  for (const e of report.errors ?? []) result.errors.push(stripAnsi(e.message ?? String(e)));
  const walk = (suite: any, titles: string[]) => {
    const here = suite.title && !suite.title.endsWith('.ts') ? [...titles, suite.title] : titles;
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests) {
        const results = t.results ?? [];
        const failing = results.find((r: any) => r.status !== 'passed' && r.status !== 'skipped');
        const r = failing ?? results[results.length - 1] ?? {};
        const trace = (r.attachments ?? []).find((a: any) => a.name === 'trace')?.path;
        result.tests.push({
          id: `${spec.file}:${spec.line}`,
          file: spec.file,
          line: spec.line,
          title: [...here, spec.title].join(' › '),
          status: failing ? failing.status : (r.status ?? 'skipped'),
          durationMs: results.reduce((a: number, x: any) => a + (x.duration ?? 0), 0),
          error: failing?.error ? {
            message: stripAnsi(failing.error.message ?? ''),
            file: failing.error.location?.file ? relative(env.testsDir, failing.error.location.file) : undefined,
            line: failing.error.location?.line,
          } : undefined,
          trace,
        });
      }
    }
    for (const child of suite.suites ?? []) walk(child, here);
  };
  for (const s of report.suites ?? []) walk(s, []);
  emit('run', { phase: 'end', passed: result.tests.filter((t) => t.status === 'passed').length, total: result.tests.length });
  return result;
}

export const passed = (r: RunResult) => r.errors.length === 0 && r.tests.length > 0 && r.tests.every((t) => t.status === 'passed');
