// Mission definitions and their automatic evaluation (spec-akademie kap. 6).
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { CONTENT_DIR, course, env } from './config.ts';
import { addXp, getState, phases, save } from './progress.ts';
import { emit } from './events.ts';
import { resetData, setFlags, withVerifyInstance } from './processes.ts';
import { passed, runTests, type RunResult } from './runner.ts';
import { analyzeDir, XPATH_OR_CSS, type FileFacts } from './static.ts';
import { runCheck } from './system.ts';
import { translate } from './errors.ts';
import { sniffTargets } from './sniff.ts';

export type Criterion = {
  type: 'form' | 'reports' | 'system' | 'tests-pass' | 'sabotage' | 'static' | 'parametrized' | 'files';
  label: string;
  fail: string;
  path?: string;
  min?: number;
  check?: string;
  id?: string;
  rule?: string;
  value?: string;
  repeatEach?: number;
  form?: string;
};
export type Part = { id: string; title: string; lesson?: string; criteria: Criterion[]; onComplete?: string };
export type Mission = {
  id: string; phase: number; title: string; story: string; goal: string; steps: string[]; hints: string[];
  folder?: string; prepare?: { from: string; to: string; label: string }; parts: Part[];
};
export type CriterionResult = { label: string; ok: boolean | null; message: string; type: string };

export function loadMissions(): Mission[] {
  return readdirSync(CONTENT_DIR)
    .filter((d) => /^faze-\d{2}$/.test(d) && existsSync(join(CONTENT_DIR, d, 'mise.json')))
    .map((d) => JSON.parse(readFileSync(join(CONTENT_DIR, d, 'mise.json'), 'utf8')) as Mission)
    .sort((a, b) => a.phase - b.phase);
}

export const missionById = (id: string) => loadMissions().find((m) => m.id === id);

// ---------- static rules ----------

const sumCalls = (facts: FileFacts[], name: string) => facts.reduce((a, f) => a + (f.calls[name] ?? 0), 0);
const specFacts = (facts: FileFacts[]) => facts.filter((f) => f.file.endsWith('.spec.ts'));

function staticRule(c: Criterion): boolean {
  const facts = analyzeDir(env.testsDir, c.path ?? '');
  const specs = specFacts(facts);
  switch (c.rule) {
    case 'uses': return sumCalls(facts, c.value!) >= (c.min ?? 1);
    case 'forbid': return sumCalls(facts, c.value!) === 0;
    case 'uses-any': return c.value!.split(',').some((n) => sumCalls(facts, n.trim()) >= 1);
    case 'distinct-getby': return Object.keys(facts.reduce((acc, f) => ({ ...acc, ...f.calls }), {} as Record<string, number>))
      .filter((n) => n.startsWith('getBy')).length >= (c.min ?? 3);
    case 'no-css': return facts.every((f) => f.cssLocators.filter(XPATH_OR_CSS).length === 0);
    case 'expects-per-test': return specs.flatMap((f) => f.tests).length > 0 && specs.flatMap((f) => f.tests).every((t) => t.expects >= (c.min ?? 1));
    case 'commented-awaits': {
      const total = specs.reduce((a, f) => a + f.awaitLines, 0);
      const commented = specs.reduce((a, f) => a + f.commentedAwaitLines, 0);
      return total > 0 && commented / total >= (c.min ?? 80) / 100;
    }
    case 'describe': return specs.some((f) => f.describes > 0);
    case 'beforeEach': return specs.some((f) => f.beforeEach > 0);
    case 'storage-state': return facts.some((f) => f.usesStorageState) || analyzeDir(env.testsDir, '').some((f) => f.usesStorageState && f.file.includes('setup'));
    case 'request': return facts.some((f) => f.usesRequest);
    case 'download': return facts.reduce((a, f) => a + f.downloadEvents, 0) >= 1;
    case 'pages-classes': {
      const pages = analyzeDir(env.testsDir, 'pages').flatMap((f) => f.exportedClasses);
      const imported = specs.some((f) => f.imports.some((i) => i.includes('pages')));
      return pages.length >= (c.min ?? 3) && imported;
    }
    case 'expects-not-fewer': {
      // Each file must keep at least as many expect() calls as the prepared original.
      const originals = analyzeDir(resolve(CONTENT_DIR), c.value!);
      return originals.every((o) => {
        const name = o.file.split('/').pop();
        const mine = specs.find((f) => f.file.endsWith(`/${name}`));
        const count = (x: FileFacts) => x.tests.reduce((a, t) => a + t.expects, 0);
        return mine ? count(mine) >= count(o) : false;
      });
    }
    case 'syntax-ok': return facts.every((f) => f.syntaxErrors === 0);
    default: return false;
  }
}

function filesRule(c: Criterion): boolean {
  const dir = join(env.testsDir, c.path ?? '');
  const walk = (d: string): string[] => existsSync(d)
    ? readdirSync(d).flatMap((n) => statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)])
    : [];
  return walk(dir).filter((f) => f.includes(c.value ?? '')).length >= (c.min ?? 1);
}

// ---------- evaluation ----------

const ensureFolder = (path: string) => existsSync(join(env.testsDir, path));

export async function checkPart(mission: Mission, part: Part): Promise<{ ok: boolean; results: CriterionResult[]; run?: RunResult }> {
  const s = getState();
  const results: CriterionResult[] = [];
  const res = (c: Criterion, ok: boolean | null, extra = '') =>
    results.push({ label: c.label, ok, message: ok ? '' : `${c.fail}${extra ? ` ${extra}` : ''}`, type: c.type });

  for (const c of part.criteria) {
    if (c.type === 'form') {
      const data = (s.forms[c.form!] as any[]) ?? [];
      const complete = data.filter((t) => t?.name?.trim() && (t.steps ?? []).filter((x: string) => x?.trim()).length >= 2 && t?.expected?.trim());
      res(c, complete.length >= (c.min ?? 1));
    } else if (c.type === 'reports') {
      const dir = resolve(env.progressDir, 'reports');
      const n = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.md')).length : 0;
      res(c, n >= (c.min ?? 1));
    } else if (c.type === 'system') {
      const r = await runCheck(c.check!, s.student.githubUser);
      res(c, r.ok, r.ok ? '' : r.detail ?? '');
    } else if (c.type === 'static') {
      res(c, ensureFolder(c.path ?? '') && staticRule(c));
    } else if (c.type === 'files') {
      res(c, filesRule(c));
    }
  }

  const testCriteria = part.criteria.filter((c) => ['tests-pass', 'sabotage', 'parametrized'].includes(c.type));
  let run: RunResult | undefined;
  if (testCriteria.length) {
    const features = { notes: s.unlockedPhase >= 10 };
    await withVerifyInstance(async () => {
      const passCrit = testCriteria.find((c) => c.type === 'tests-pass');
      const path = passCrit?.path ?? testCriteria[0].path ?? '';
      if (!ensureFolder(path)) {
        for (const c of testCriteria) res(c, false, `Složka tests/${path} zatím neexistuje.`);
        return;
      }
      await resetData();
      await setFlags({ active: [], features });
      run = await runTests([path], { repeatEach: passCrit?.repeatEach, label: `Kontrola mise ${mission.id}` });
      const green = passed(run);
      for (const c of testCriteria) {
        if (c.type === 'tests-pass') {
          const count = new Set(run.tests.map((t) => `${t.id} ${t.title}`)).size;
          const extra = !green ? 'Některé testy neprošly, podívej se na výsledky níže.' : count < (c.min ?? 1) ? `Máš ${count}, potřebuješ aspoň ${c.min}.` : '';
          res(c, green && count >= (c.min ?? 1), extra);
        } else if (c.type === 'parametrized') {
          const byLine = new Map<string, number>();
          for (const t of run.tests) byLine.set(t.id, (byLine.get(t.id) ?? 0) + 1);
          const titlesPerLine = new Map<string, Set<string>>();
          for (const t of run.tests) {
            if (!titlesPerLine.has(t.id)) titlesPerLine.set(t.id, new Set());
            titlesPerLine.get(t.id)!.add(t.title);
          }
          res(c, [...titlesPerLine.values()].some((set) => set.size >= (c.min ?? 3)));
        }
      }
      for (const c of testCriteria.filter((x) => x.type === 'sabotage')) {
        if (!green) { res(c, null, 'Nejdřív musí všechny testy projít.'); continue; }
        await resetData();
        await setFlags({ active: [], sabotage: [c.id!], features });
        const sab = await runTests([c.path ?? path], { label: 'Zkouška odolnosti' });
        if (process.env.AKADEMIE_DEBUG) console.error(`[sabotage ${c.id}]`, sab.errors, sab.tests.map((t) => `${t.status} ${t.title}`));
        res(c, sab.tests.some((t) => t.status !== 'passed'));
      }
      await setFlags({ active: [], features });
    });
  }

  const ok = results.every((r) => r.ok === true);
  return { ok, results, run };
}

function missionXp(phase: number) {
  if (phase <= 4) return course.xp.missionEarly;
  if (phase <= 7) return course.xp.missionMid;
  return course.xp.missionLate;
}

export async function checkMission(missionId: string, partId: string) {
  const mission = missionById(missionId);
  const part = mission?.parts.find((p) => p.id === partId);
  if (!mission || !part) throw new Error('Neznámá mise.');
  const result = await checkPart(mission, part);
  const s = getState();
  const entry = (s.missions[mission.id] ??= { completedAt: null, parts: {} });

  if (result.ok && !entry.parts[part.id]) {
    entry.parts[part.id] = new Date().toISOString();
    if (mission.parts.length > 1) addXp(25, `Mise ${mission.id}: ${part.title}`);
    if (part.onComplete === 'deploy-visual') {
      s.b21Triggered = true;
      emit('celebrate', { kind: 'deploy', text: 'Vývojáři nasadili novou verzi Barkleys. Pusť testy!' });
    }
  }
  const allDone = mission.parts.every((p) => entry.parts[p.id]);
  if (allDone && !entry.completedAt) {
    entry.completedAt = new Date().toISOString();
    addXp(missionXp(mission.phase), `Mise ${mission.id}`);
    completePhase(mission.phase);
    emit('celebrate', { kind: 'mission', missionId: mission.id });
  }
  save();

  const translated = result.run?.tests.filter((t) => t.status !== 'passed' && t.error).map((t) => ({ ...t, translation: translate(t.error!.message) })) ?? [];
  // A successful check also sniffs the mission's tests for hidden bugs (AK-MIS-02).
  const testPath = part.criteria.find((c) => c.type === 'tests-pass')?.path;
  return { ok: result.ok, results: result.results, tests: result.run?.tests ?? [], failures: translated, missionDone: allDone, sniffPath: result.ok ? testPath ?? null : null };
}

export function completePhase(phaseId: number) {
  const s = getState();
  const phase = phases.find((p) => p.id === phaseId);
  if (!phase) return;
  if (!s.badges.some((b) => b.id === phase.badge.id)) {
    s.badges.push({ id: phase.badge.id, at: new Date().toISOString() });
    addXp(course.xp.badge, `Odznak ${phase.badge.name}`);
    emit('celebrate', { kind: 'badge', badge: phase.badge, phase: phase.id });
  }
  if (s.unlockedPhase === phaseId && phaseId < phases.length - 1) s.unlockedPhase = phaseId + 1;
  if (phaseId === phases.length - 1 && !s.finished) {
    s.finished = new Date().toISOString();
    emit('celebrate', { kind: 'finish' });
  }
}

export { sniffTargets };
