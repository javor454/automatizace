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

    const stillActive = new Set(active);
    for (const t of all.tests.filter((x) => x.status !== 'passed' && x.status !== 'skipped')) {
      emit('sniff', { phase: 'test', title: t.title });
      await resetData();
      await setFlags({ active: [], features });
      const clean = await runTests([t.id], { label: 'Bez bugů' });
      if (clean.tests.some((x) => x.status !== 'passed') || clean.tests.length === 0) {
        out.broken.push({ ...t, translation: translate(t.error?.message ?? '') });
        continue;
      }
      for (const bug of [...stillActive]) {
        await resetData();
        await setFlags({ active: [bug], features });
        const withBug = await runTests([t.id], { label: `Stopa ${bug}` });
        if (withBug.tests.some((x) => x.status !== 'passed')) {
          const meta = bugdex.find((b) => b.id === bug)!;
          out.caught.push({ bug, name: meta.name, test: t.title, file: t.file, regression: phaseOfFile(t.file) < meta.phase });
          stillActive.delete(bug);
          break;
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
