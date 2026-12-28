// "Pustit Žofrého čmuchat": finds which failing tests catch which hidden bugs (spec-akademie kap. 7).
import { existsSync } from 'node:fs';
import { course, env } from './config.ts';
import { activeBugs, addXp, bugdex, getState, save } from './progress.ts';
import { emit } from './events.ts';
import { resetData, setFlags, withVerifyInstance } from './processes.ts';
import { runTests, type TestResult } from './runner.ts';
import { translate } from './errors.ts';

export type SniffSummary = {
  total: number;
  passed: number;
  broken: (TestResult & { translation: ReturnType<typeof translate> })[];
  caught: { bug: string; name: string; test: string; file: string; regression: boolean }[];
  activeBugs: number;
};

export const sniffTargets = (path?: string | null) => (path ? [path] : ['']);

const phaseOfFile = (file: string) => Number(file.match(/faze-(\d{2})/)?.[1] ?? NaN);

export async function sniff(path?: string | null): Promise<SniffSummary> {
  if (!existsSync(env.testsDir)) return { total: 0, passed: 0, broken: [], caught: [], activeBugs: 0 };
  const s = getState();
  const features = { notes: s.unlockedPhase >= 10 };
  const active = activeBugs();
  emit('sniff', { phase: 'start', activeBugs: active.length });

  const summary = await withVerifyInstance(async () => {
    await resetData();
    await setFlags({ active, features });
    const all = await runTests(sniffTargets(path), { label: 'Žofré čmuchá' });
    const out: SniffSummary = { total: all.tests.length, passed: all.tests.filter((t) => t.status === 'passed').length, broken: [], caught: [], activeBugs: active.length };
    for (const e of all.errors) out.broken.push({ id: '', file: '', line: 0, title: 'Spuštění testů', status: 'failed', durationMs: 0, error: { message: e }, translation: translate(e) });

    // Batch the work: one clean run for all failing tests, then one run per active bug
    // with every still-unexplained test (instead of tests × bugs single runs).
    const failing = all.tests.filter((x) => x.status !== 'passed' && x.status !== 'skipped');
    if (failing.length) {
      emit('sniff', { phase: 'test', title: `Ověřuji ${failing.length} padajících testů bez bugů` });
      await resetData();
      await setFlags({ active: [], features });
      const clean = await runTests(failing.map((t) => t.id), { label: 'Bez bugů' });
      const cleanStatus = new Map(clean.tests.map((t) => [t.id, t.status]));
      let unexplained = failing.filter((t) => cleanStatus.get(t.id) === 'passed');
      for (const t of failing.filter((x) => cleanStatus.get(x.id) !== 'passed')) {
        out.broken.push({ ...t, translation: translate(t.error?.message ?? '') });
      }
      for (const bug of active) {
        if (!unexplained.length) break;
        await resetData();
        await setFlags({ active: [bug], features });
        const withBug = await runTests(unexplained.map((t) => t.id), { label: `Stopa ${bug}` });
        const failed = new Set(withBug.tests.filter((x) => x.status !== 'passed').map((x) => x.id));
        const catcher = unexplained.find((t) => failed.has(t.id));
        if (catcher) {
          const meta = bugdex.find((b) => b.id === bug)!;
          out.caught.push({ bug, name: meta.name, test: catcher.title, file: catcher.file, regression: phaseOfFile(catcher.file) < meta.phase });
          unexplained = unexplained.filter((t) => !failed.has(t.id));
        }
      }
    }
    return out;
  });

  if (summary.caught.length) {
    for (const c of summary.caught) {
      s.bugs[c.bug] = { state: 'caught', caughtAt: new Date().toISOString(), testTitle: c.test, testFile: c.file, regression: c.regression };
      addXp(course.xp.bugCaught, `Chycený bug ${c.name}`);
      emit('celebrate', { kind: 'bug', bug: c.bug, name: c.name });
      if (c.regression && !s.badges.some((b) => b.id === 'regrese')) {
        s.badges.push({ id: 'regrese', at: new Date().toISOString() });
        addXp(course.xp.regression, 'Odznak Regrese');
        emit('celebrate', { kind: 'badge', badge: { id: 'regrese', name: 'Regrese!' } });
      }
    }
    // Caught bugs disappear from bugs.json — "the developers fixed it" (AK-SNIFF-04).
    save();
  }
  emit('sniff', { phase: 'end', ...summary });
  return summary;
}
