import type { FastifyInstance, FastifyRequest } from 'fastify';
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { CONTENT_DIR, ROOT, course, env } from './config.ts';
import { subscribe } from './events.ts';
import {
  activeBugs, addXp, backupState, bugdex, getState, phases, publicState, resetState, save, update,
} from './progress.ts';
import { checkMission, completePhase, loadMissions, missionById } from './missions.ts';
import { sniff } from './sniff.ts';
import { barkleysStatus, resetData, restartMain, healthy } from './processes.ts';
import { evaluateLocator, ParseError } from './locatorLab.ts';
import { openTrace, runCheck, switchToFork } from './system.ts';
import { activity, startTraining, stats, stopTraining } from './training.ts';

class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const body = (req: FastifyRequest) => (req.body ?? {}) as Record<string, any>;

function requireJirka(req: FastifyRequest) {
  if (req.headers['x-jirka-pin'] !== course.jirkaPin) throw new HttpError(403, 'Špatný PIN.');
}

function fullState() {
  return {
    ...publicState(),
    stats: stats(),
    barkleys: barkleysStatus(),
    paths: { root: ROOT, tests: env.testsDir },
    barkleysUrl: `http://localhost:${env.appPort}`,
    upstream: course.upstream,
    levels: course.levels,
  };
}

const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'hlaseni';

export default async function api(app: FastifyInstance) {
  app.setErrorHandler((err, _req, reply) => {
    const status = err instanceof HttpError ? err.status : err instanceof ParseError ? 400 : 500;
    if (status >= 500) console.error(err);
    reply.code(status).send({ error: (err as Error).message });
  });

  app.get('/api/events', (req, reply) => subscribe(reply));

  app.get('/api/state', async () => fullState());

  app.get('/api/content', async () => ({ phases, missions: loadMissions() }));

  app.post('/api/student', async (req) => {
    const b = body(req);
    update((s) => {
      if (typeof b.name === 'string') s.student.name = b.name.trim().slice(0, 60);
      if (typeof b.githubUser === 'string') s.student.githubUser = b.githubUser.trim().slice(0, 39);
      if (typeof b.email === 'string') s.student.email = b.email.trim().slice(0, 120);
      if (b.welcomed === true) s.welcomed = true;
    });
    return fullState();
  });

  app.post('/api/settings', async (req) => {
    update((s) => { if (typeof body(req).sound === 'boolean') s.settings.sound = body(req).sound; });
    return fullState();
  });

  app.post('/api/exercises/:key', async (req) => {
    const key = String((req.params as any).key);
    const perfect = body(req).perfect === true;
    const s = getState();
    if (!s.exercises[key]) {
      s.exercises[key] = { completedAt: new Date().toISOString(), perfect };
      if (perfect && key.includes(':quiz')) addXp(course.xp.quizPerfect, `Kvíz bez chyby (${key})`);
      save();
    }
    activity();
    return fullState();
  });

  app.post('/api/lessons/:id/complete', async (req) => {
    const id = String((req.params as any).id);
    const phase = phases.find((p) => p.lessons.some((l) => l.id === id));
    if (!phase) throw new HttpError(404, 'Neznámá lekce.');
    if (phase.id > getState().unlockedPhase) throw new HttpError(400, 'Fáze je zatím zamčená.');
    const s = getState();
    if (!s.lessons[id]) {
      s.lessons[id] = { completedAt: new Date().toISOString() };
      addXp(course.xp.lesson, `Lekce ${id}`);
      save();
    }
    return fullState();
  });

  app.post('/api/forms/:name', async (req) => {
    const name = String((req.params as any).name);
    if (!/^[a-z-]+$/.test(name)) throw new HttpError(400, 'Neplatný formulář.');
    update((s) => { s.forms[name] = body(req).data; });
    activity();
    return fullState();
  });

  app.post('/api/reports', async (req) => {
    const b = body(req);
    const required = ['area', 'title', 'steps', 'expected', 'actual', 'severity'];
    const missing = required.filter((k) => !String(b[k] ?? '').trim());
    if (missing.length) throw new HttpError(400, `Vyplň všechna pole (${missing.join(', ')}).`);
    const dir = resolve(env.progressDir, 'reports');
    mkdirSync(dir, { recursive: true });
    const date = new Date().toISOString().slice(0, 10);
    let file = `${date}-${slug(b.title)}.md`;
    for (let n = 2; existsSync(join(dir, file)); n++) file = `${date}-${slug(b.title)}-${n}.md`;
    const md = `# ${b.title}\n\n- **Oblast:** ${b.area}\n- **Závažnost:** ${b.severity}\n- **Nahlášeno:** ${date}\n${b.requirement ? `- **Požadavek:** ${b.requirement}\n` : ''}\n## Kroky k reprodukci\n\n${b.steps}\n\n## Očekávaný výsledek\n\n${b.expected}\n\n## Skutečný výsledek\n\n${b.actual}\n`;
    writeFileSync(join(dir, file), md);
    const s = getState();
    const reports = ((s.forms.reports as any[]) ?? []);
    reports.push({ file, area: b.area, title: b.title, at: new Date().toISOString() });
    s.forms.reports = reports;
    addXp(course.xp.report, `Hlášení: ${b.title}`);
    save();
    return fullState();
  });

  app.post('/api/missions/:id/prepare', async (req) => {
    const mission = missionById(String((req.params as any).id));
    if (!mission?.prepare) throw new HttpError(404, 'Mise nic nepřipravuje.');
    const from = resolve(CONTENT_DIR, mission.prepare.from);
    const to = resolve(env.testsDir, mission.prepare.to);
    mkdirSync(to, { recursive: true });
    const copied: string[] = [];
    for (const f of readdirSync(from)) {
      if (existsSync(join(to, f))) continue; // never overwrite the student's work
      cpSync(join(from, f), join(to, f));
      copied.push(f);
    }
    return { copied };
  });

  app.post('/api/missions/:id/:part/check', async (req) => {
    const { id, part } = req.params as any;
    activity();
    return checkMission(String(id), String(part));
  });

  app.post('/api/sniff', async (req) => {
    activity();
    const path = body(req).path;
    return sniff(typeof path === 'string' && /^[\w\-/]*$/.test(path) ? path : null);
  });

  app.get('/api/barkleys', async () => ({ status: barkleysStatus(), healthy: await healthy() }));
  app.post('/api/barkleys/restart', async () => { await restartMain(); return { status: barkleysStatus() }; });
  app.post('/api/barkleys/reset', async () => { await resetData(); return { ok: true }; });

  app.post('/api/locator-lab', async (req) => {
    const b = body(req);
    activity();
    return evaluateLocator(String(b.source ?? ''), String(b.page ?? '/prehled'), String(b.as ?? 'poradce'));
  });

  app.post('/api/system/check', async (req) => runCheck(String(body(req).name), getState().student.githubUser));

  app.post('/api/system/switch-fork', async (req) => {
    const b = body(req);
    const res = await switchToFork(String(b.user ?? ''), String(b.name ?? ''), String(b.email ?? ''));
    if (res.ok) update((s) => { s.student.githubUser = String(b.user); s.student.email = String(b.email); });
    return res;
  });

  app.post('/api/open-trace', async (req) => { await openTrace(String(body(req).path ?? '')); return { ok: true }; });

  app.post('/api/training/start', async () => { startTraining(); return fullState(); });
  app.post('/api/training/stop', async () => { stopTraining(); return fullState(); });
  app.post('/api/activity', async () => { activity(); return { ok: true }; });

  // ---- Jirkův panel (AK-ADM-*) ----
  app.post('/api/jirka/login', async (req) => {
    if (String(body(req).pin) !== course.jirkaPin) throw new HttpError(403, 'Špatný PIN.');
    return { ok: true };
  });

  app.get('/api/jirka/overview', async (req) => {
    requireJirka(req);
    const s = getState();
    return {
      student: s.student,
      unlockedPhase: s.unlockedPhase,
      xp: s.xp,
      stats: stats(),
      lessons: Object.keys(s.lessons).length,
      missions: Object.entries(s.missions).map(([id, m]) => ({ id, done: !!m.completedAt, parts: Object.keys(m.parts) })),
      bugs: bugdex.map((b) => ({ id: b.id, phase: b.phase, name: b.name, state: s.bugs[b.id] ? 'caught' : activeBugs().includes(b.id) ? 'active' : 'locked' })),
      b21Triggered: s.b21Triggered,
      lastXp: s.xpLog.slice(-10).reverse(),
      barkleys: barkleysStatus(),
    };
  });

  app.post('/api/jirka/unlock', async (req) => {
    requireJirka(req);
    const target = Number(body(req).phase);
    if (!(target >= 0 && target < phases.length)) throw new HttpError(400, 'Neplatná fáze.');
    update((s) => { s.unlockedPhase = target; });
    return fullState();
  });

  app.post('/api/jirka/complete-phase', async (req) => {
    requireJirka(req);
    const id = Number(body(req).phase);
    const s = getState();
    const phase = phases.find((p) => p.id === id);
    if (!phase) throw new HttpError(400, 'Neplatná fáze.');
    for (const l of phase.lessons) s.lessons[l.id] ??= { completedAt: new Date().toISOString() };
    s.missions[phase.mission] = { completedAt: new Date().toISOString(), parts: Object.fromEntries((missionById(phase.mission)?.parts ?? []).map((p) => [p.id, new Date().toISOString()])) };
    completePhase(id);
    save();
    return fullState();
  });

  app.post('/api/jirka/xp', async (req) => {
    requireJirka(req);
    const amount = Number(body(req).amount);
    if (!Number.isInteger(amount) || Math.abs(amount) > 5000) throw new HttpError(400, 'Neplatné XP.');
    addXp(amount, 'Bonus od Jirky');
    save();
    return fullState();
  });

  app.post('/api/jirka/bug', async (req) => {
    requireJirka(req);
    const { id, caught } = body(req);
    if (!bugdex.some((b) => b.id === id)) throw new HttpError(400, 'Neznámý bug.');
    update((s) => {
      if (caught) s.bugs[id] = { state: 'caught', caughtAt: new Date().toISOString(), testTitle: '(označil Jirka)', testFile: '', regression: false };
      else delete s.bugs[id];
    });
    return fullState();
  });

  app.post('/api/jirka/b21', async (req) => {
    requireJirka(req);
    update((s) => { s.b21Triggered = body(req).on === true; });
    return fullState();
  });

  app.post('/api/jirka/reset', async (req) => {
    requireJirka(req);
    if (body(req).confirm !== 'RESET') throw new HttpError(400, 'Potvrď napsáním RESET.');
    resetState();
    return fullState();
  });

  app.post('/api/jirka/backup', async (req) => {
    requireJirka(req);
    return { file: backupState() };
  });

  app.get('/api/jirka/selftest', async (req) => {
    requireJirka(req);
    const checks = [
      { name: 'Barkleys odpovídá', ok: await healthy() },
      { name: 'Složka s testy existuje', ok: existsSync(env.testsDir) },
      { name: 'Chromium pro Playwright', ok: existsSync(resolve(process.env.HOME ?? '', 'Library/Caches/ms-playwright')) || process.platform !== 'darwin' },
      { name: 'Ukázkový test fáze 1', ok: existsSync(resolve(env.testsDir, 'faze-01/ukazka.spec.ts')) },
      { name: 'VS Code (příkaz code)', ok: (await runCheck('vscode-cli', '')).ok },
    ];
    return { checks };
  });
}
