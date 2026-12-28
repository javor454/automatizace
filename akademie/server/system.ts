// Environment checks for phase 1 and 9 (AK-CRIT-02) and the "switch to my fork" helper (AK-SET-03).
// Only fixed commands with validated arguments are executed (AK-TECH-09).
import { execFile } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { ROOT, course, env } from './config.ts';

export type CheckResult = { ok: boolean; detail?: string };

function sh(cmd: string, args: string[], timeoutMs = 20_000): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((done) => {
    execFile(cmd, args, { cwd: ROOT, timeout: timeoutMs }, (err, stdout, stderr) => {
      done({ code: err ? (typeof (err as any).code === 'number' ? (err as any).code : 1) : 0, stdout: String(stdout), stderr: String(stderr) });
    });
  });
}

const GITHUB_NAME = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;

async function github(path: string): Promise<any | null> {
  try {
    const res = await fetch(`https://api.github.com${path}`, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'akademie-automatizace' },
      signal: AbortSignal.timeout(10_000),
    });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

/** owner/repo of the origin remote, if it points to GitHub. */
export async function originRepo(): Promise<{ owner: string; repo: string } | null> {
  const r = await sh('git', ['remote', 'get-url', 'origin']);
  const m = r.stdout.trim().match(/github\.com[:/]([^/]+)\/([^/.]+?)(?:\.git)?$/);
  return m ? { owner: m[1], repo: m[2] } : null;
}

function fake(name: string): CheckResult | null {
  if (!env.fakeSystem || !existsSync(env.fakeSystem)) return null;
  const all = JSON.parse(readFileSync(env.fakeSystem, 'utf8'));
  return name in all ? all[name] : null;
}

export const CHECKS: Record<string, (user: string) => Promise<CheckResult>> = {
  'node-installed': async () => ({ ok: true, detail: process.version }),

  'vscode-cli': async () => {
    const r = await sh('code', ['--version']);
    return r.code === 0 ? { ok: true, detail: r.stdout.split('\n')[0] } : { ok: false, detail: 'Příkaz code nebyl nalezen.' };
  },

  'claude-code-extension': async () => {
    const r = await sh('code', ['--list-extensions']);
    const ok = r.stdout.split('\n').some((l) => l.trim().toLowerCase() === 'anthropic.claude-code');
    return ok ? { ok: true } : { ok: false, detail: 'Rozšíření Claude Code ve VS Code zatím není.' };
  },

  'github-user-exists': async (user) => {
    if (!GITHUB_NAME.test(user)) return { ok: false, detail: 'Zadej své uživatelské jméno na GitHubu.' };
    const u = await github(`/users/${user}`);
    return u ? { ok: true, detail: u.html_url } : { ok: false, detail: `Účet ${user} na GitHubu nevidím.` };
  },

  'origin-is-fork': async (user) => {
    const origin = await originRepo();
    if (!origin || origin.owner.toLowerCase() !== user.toLowerCase()) {
      return { ok: false, detail: 'Lokální projekt ještě není přepnutý na tvůj fork.' };
    }
    const repo = await github(`/repos/${origin.owner}/${origin.repo}`);
    const parent = repo?.parent?.full_name?.toLowerCase();
    const ok = repo?.fork === true && parent === `${course.upstream.owner}/${course.upstream.repo}`.toLowerCase();
    return ok ? { ok: true, detail: repo.html_url } : { ok: false, detail: 'Fork na GitHubu nevidím.' };
  },

  'pushed-commit': async () => {
    await sh('git', ['fetch', 'origin'], 30_000);
    await sh('git', ['fetch', 'upstream'], 30_000);
    const r = await sh('git', ['rev-list', '--count', 'upstream/main..origin/main']);
    const n = Number(r.stdout.trim());
    return n > 0 ? { ok: true, detail: `${n} tvých commitů na GitHubu` } : { ok: false, detail: 'Na GitHubu zatím není žádný tvůj commit.' };
  },

  'actions-green': async () => {
    const origin = await originRepo();
    if (!origin) return { ok: false, detail: 'Neznám tvé repo na GitHubu.' };
    const runs = await github(`/repos/${origin.owner}/${origin.repo}/actions/runs?branch=main&per_page=10`);
    const mine = (runs?.workflow_runs ?? []).filter((r: any) => !/barkleys-verify/.test(r.path ?? ''));
    const last = mine[0];
    if (!last) return { ok: false, detail: 'Na GitHubu zatím neproběhla žádná pipeline.' };
    return last.conclusion === 'success' ? { ok: true, detail: last.html_url } : { ok: false, detail: `Poslední pipeline: ${last.conclusion ?? last.status}` };
  },

  'pages-report-online': async () => {
    const origin = await originRepo();
    if (!origin) return { ok: false, detail: 'Neznám tvé repo na GitHubu.' };
    const url = `https://${origin.owner.toLowerCase()}.github.io/${origin.repo}/`;
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
      return res.ok ? { ok: true, detail: url } : { ok: false, detail: `${url} zatím neodpovídá.` };
    } catch {
      return { ok: false, detail: `${url} zatím neodpovídá.` };
    }
  },

  'workflow-file': async () => {
    const dir = resolve(ROOT, '.github/workflows');
    const files = existsSync(dir) ? readdirSync(dir).filter((f) => /\.ya?ml$/.test(f) && f !== 'barkleys-verify.yml') : [];
    const runsTests = files.some((f) => /playwright test|npx playwright/.test(readFileSync(resolve(dir, f), 'utf8')));
    return runsTests ? { ok: true, detail: files.join(', ') } : { ok: false, detail: 'Chybí workflow, který spouští tvoje testy.' };
  },

  'readme-portfolio': async () => {
    const readme = existsSync(resolve(ROOT, 'README.md')) ? readFileSync(resolve(ROOT, 'README.md'), 'utf8') : '';
    const badge = /actions\/workflows\/.+\/badge\.svg/.test(readme);
    const report = /github\.io/.test(readme);
    return badge && report ? { ok: true } : { ok: false, detail: `README: ${badge ? '' : 'chybí badge pipeline. '}${report ? '' : 'Chybí odkaz na report.'}` };
  },
};

export async function runCheck(name: string, user: string): Promise<CheckResult> {
  const f = fake(name);
  if (f) return f;
  const check = CHECKS[name];
  if (!check) return { ok: false, detail: `Neznámá kontrola ${name}` };
  return check(user);
}

/** Points origin at the student's fork and upstream at the course repo (AK-SET-03). */
export async function switchToFork(user: string, name: string, email: string): Promise<CheckResult> {
  if (!GITHUB_NAME.test(user)) return { ok: false, detail: 'Neplatné uživatelské jméno.' };
  if (!/^[^\s@]+@[^\s@]+$/.test(email) || name.trim().length < 2 || /[\n\r]/.test(name)) return { ok: false, detail: 'Vyplň jméno a e-mail.' };
  if (env.fakeSystem) return fake('switch-fork') ?? { ok: true };
  const forkUrl = `https://github.com/${user}/${course.upstream.repo}.git`;
  const remotes = (await sh('git', ['remote'])).stdout.split('\n');
  if (!remotes.includes('upstream')) await sh('git', ['remote', 'add', 'upstream', course.upstream.httpsUrl]);
  else await sh('git', ['remote', 'set-url', 'upstream', course.upstream.httpsUrl]);
  await sh('git', ['remote', 'set-url', 'origin', forkUrl]);
  await sh('git', ['config', 'user.name', name.trim()]);
  await sh('git', ['config', 'user.email', email.trim()]);
  return { ok: true, detail: forkUrl };
}

export async function openTrace(path: string): Promise<void> {
  // Only traces produced by our own runs (inside the repo's test-results) may be opened.
  const abs = resolve(path);
  if (!abs.startsWith(ROOT) || !abs.endsWith('.zip') || !existsSync(abs)) throw new Error('Neplatná cesta k trace.');
  execFile('npx', ['playwright', 'show-trace', abs], { cwd: ROOT });
}
